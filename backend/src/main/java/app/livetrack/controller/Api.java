package app.livetrack.controller;
import app.livetrack.dto.Commands.*;
import app.livetrack.mapper.Rows;
import app.livetrack.notification.Dispatch.Refresh;
import app.livetrack.repository.Accounts;
import app.livetrack.service.Tracking;
import app.livetrack.security.*;
import app.livetrack.util.Secrets;
import static app.livetrack.validation.Checks.*;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;
import java.util.*;
import java.time.*;
import java.sql.Timestamp;
import com.google.firebase.auth.FirebaseAuthException;

@RestController @RequestMapping("/api") @Transactional
public class Api {
    private final JdbcTemplate db;
    private final Accounts accounts;
    private final Rows rows;
    private final Tracking tracking;
    private final ApplicationEventPublisher events;
    private final Verifier verifier;

    public Api(JdbcTemplate db,Accounts accounts,Rows rows,Tracking tracking,ApplicationEventPublisher events,Verifier verifier){
        this.db=db;this.accounts=accounts;this.rows=rows;this.tracking=tracking;this.events=events;this.verifier=verifier;
    }

    @PostMapping("/register")
    public Map<String,UUID> register(@AuthenticationPrincipal Identity me,@RequestHeader("X-Device-Key") String proof,@Valid @RequestBody Register r){
        db.update("""
            insert into users(id,name,email,phone) values(?,?,?,?) on conflict(id) do update
            set name=excluded.name,email=excluded.email,phone=excluded.phone,updated_at=now()
            """,me.id(),me.name(),me.email(),me.phone());
        if(r.push()!=null)db.update("update devices set push_token=null where push_token=? and owner_id=?",r.push(),me.id());
        var id=db.queryForObject("""
            insert into devices(owner_id,name,model,proof,push_token) values(?,?,?,?,?)
            on conflict(proof) do update set push_token=excluded.push_token,updated_at=now()
            where devices.owner_id=excluded.owner_id and devices.revoked_at is null returning id
            """,UUID.class,me.id(),r.name(),r.model(),Secrets.digest(proof),r.push());
        return Map.of("id",id);
    }
    @GetMapping("/state")
    public Map<String,Object> state(@AuthenticationPrincipal Identity me){return tracking.state(me);}
    @PostMapping("/position")
    public void point(@AuthenticationPrincipal Identity me,@Valid @RequestBody Point p){tracking.insert(me,p);}
    @PostMapping("/sharing")
    public void sharing(@AuthenticationPrincipal Identity me,@Valid @RequestBody Share s){
        tracking.lock(me,me.device());
        require(Set.of(0,1,7,30).contains(s.days()));
        if(!s.active()) tracking.stop(me,me.device());
        db.update("update devices set active=?,history_days=?,alerts=?,paused=false,active_until=null where id=?",s.active(),s.days(),s.alerts(),me.device());
        if(s.days()==0)db.update("update sharing_permissions set allow_history=false where device_id=?",me.device());
        else db.update("update location_history set expires_at=least(expires_at,recorded_at+?*interval '1 day') where device_id=?",s.days(),me.device());
        if(!s.alerts()){
            db.update("update sharing_permissions set allow_alerts=false where device_id=?",me.device());
            db.update("delete from geofence_events where device_id=?",me.device());
        }
        tracking.audit(me,s.active()?"enable":"disable");
    }
    @PostMapping("/pause")
    public void pause(@AuthenticationPrincipal Identity me){
        tracking.lock(me,me.device());
        tracking.viewers(me.device());
        require(db.update("update devices set paused=true where id=? and active",me.device())==1);
        db.update("delete from location_updates where device_id=?",me.device());
        db.update("delete from sos_events where device_id=?",me.device());
        tracking.audit(me,"paused");
    }
    @PostMapping("/resume")
    public void resume(@AuthenticationPrincipal Identity me){
        tracking.lock(me,me.device());
        require(db.update("update devices set paused=false where id=? and active and paused and (active_until is null or active_until>now())",me.device())==1);
        tracking.audit(me,"resumed");
        tracking.viewers(me.device());
    }
    private void owned(Identity me,UUID circle){
        if(circle!=null)require(!db.queryForList("select id from circles where id=? and owner_id=?",circle,me.id()).isEmpty());
    }
    private void request(String viewer,String recipient,UUID circle){
        if(viewer.equals(recipient))return;
        int count=db.update("""
            insert into sharing_requests(viewer_id,recipient_id,circle_id) select ?,?,? where not exists
            (select 1 from sharing_requests where viewer_id=? and recipient_id=? and created_at>now()-interval '5 minutes' and answered_at is null)
            """,viewer,recipient,circle,viewer,recipient);
        if(count>0)tracking.notify(recipient,"New sharing request");
    }
    @PostMapping("/invite")
    public void invite(@AuthenticationPrincipal Identity me,@Valid @RequestBody Invite invite){
        owned(me,invite.circle());
        var address=invite.address().trim().toLowerCase(Locale.ROOT);
        require(address.matches("[+]\\d{8,15}|[^ @]+@[^ @]+[.][^ @]+"));
        (address.contains("@")?accounts.findByEmail(address):accounts.findByPhone(address))
            .ifPresent(user->request(me.id(),user.id,invite.circle()));
        tracking.audit(me,"invite");
    }
    @PostMapping("/link")
    public Map<String,String> link(@AuthenticationPrincipal Identity me,@RequestBody Link link){
        owned(me,link.circle());
        String token=Secrets.token();
        db.update("insert into pairing_tokens(digest,viewer_id,circle_id) values(?,?,?)",Secrets.digest(token),me.id(),link.circle());
        return Map.of("token",token);
    }
    @PostMapping("/redeem")
    public void redeem(@AuthenticationPrincipal Identity me,@Valid @RequestBody Redeem redeem){
        var link=rows.list("""
            update pairing_tokens set consumed_at=now() where digest=? and expires_at>now() and consumed_at is null
            and viewer_id<>? returning viewer_id,circle_id
            """,Secrets.digest(redeem.token()),me.id());
        require(link.size()==1);
        request((String)link.getFirst().get("viewerId"),me.id(),(UUID)link.getFirst().get("circleId"));
    }
    @PostMapping("/answer")
    public void answer(@AuthenticationPrincipal Identity me,@Valid @RequestBody Answer a){
        tracking.lock(me,me.device());
        var requests=rows.list("""
            update sharing_requests set answered_at=now(),accepted=? where recipient_id=? and id=? and answered_at is null
            and expires_at>now() returning viewer_id,circle_id
            """,a.accept(),me.id(),a.id());
        require(requests.size()==1);
        var r=requests.getFirst();
        String viewer=(String)r.get("viewerId");
        if(a.accept()){
            require(db.update("update devices set active=true,active_until=null where id=? and not paused",me.device())==1);
            db.update("""
                insert into sharing_permissions(device_id,viewer_id,expires_at,allow_history,allow_alerts)
                select id,?,now()+?*interval '1 minute',? and history_days>0,? and alerts from devices where id=?
                on conflict(device_id,viewer_id) do update set created_at=now(),expires_at=excluded.expires_at,revoked_at=null,
                allow_history=excluded.allow_history,allow_alerts=excluded.allow_alerts
                """,viewer,a.minutes(),a.history(),a.alerts(),me.device());
            if(r.get("circleId")!=null)db.update("insert into circle_members(circle_id,member_id) values(?,?) on conflict do nothing",r.get("circleId"),me.id());
            tracking.notify(viewer,me.name()+" accepted your request");
        }
        tracking.audit(me,a.accept()?"approved":"declined");
    }
    @DeleteMapping("/viewers/{id}")
    public void revoke(@AuthenticationPrincipal Identity me,@PathVariable String id){
        tracking.lock(me,me.device());
        int n=db.update("update sharing_permissions set revoked_at=now() where device_id=? and viewer_id=? and revoked_at is null",me.device(),id);
        db.update("delete from geofence_events where device_id=? and zone_id in(select id from geofences where owner_id=?)",me.device(),id);
        db.update("delete from sos_events where device_id=? and viewer_id=?",me.device(),id);
        if(n>0)tracking.refresh(id);
        tracking.audit(me,"revoked");
    }
    @DeleteMapping("/devices/{id}")
    public void remove(@AuthenticationPrincipal Identity me,@PathVariable UUID id){
        tracking.stop(me,id);
        db.update("delete from location_history where device_id=?",id);
        db.update("update devices set push_token=null,revoked_at=now() where id=?",id);
        tracking.refresh(me.id());
    }
    @PostMapping("/ring/{id}")
    public void ring(@AuthenticationPrincipal Identity me,@PathVariable UUID id){
        tracking.lock(me,id);
        events.publishEvent(new Refresh(me.id(),"Your account is looking for this device.",id));
    }
    @GetMapping("/history")
    public List<Map<String,Object>> history(@AuthenticationPrincipal Identity me,@RequestParam UUID device,@RequestParam Instant start){
        return rows.list("""
            select h.lat,h.lng,h.recorded_at from location_history h join devices d on d.id=h.device_id
            where d.id=? and h.expires_at>now() and h.recorded_at>=? and h.recorded_at<?
            and (d.owner_id=? or exists(select 1 from authorized p where p.device_id=d.id and p.viewer_id=?
            and p.allow_history and d.history_days>0 and h.recorded_at>=p.created_at)) order by h.recorded_at
            """,device,Timestamp.from(start),Timestamp.from(start.plusSeconds(86400)),me.id(),me.id());
    }
    @DeleteMapping("/history")
    public void erase(@AuthenticationPrincipal Identity me){
        db.update("delete from location_history where device_id=?",me.device());
        tracking.viewers(me.device());
    }
    @PostMapping("/zones")
    public void zone(@AuthenticationPrincipal Identity me,@Valid @RequestBody Zone z){
        db.update("insert into geofences(owner_id,name,lat,lng,radius) values(?,?,?,?,?)",me.id(),z.name(),z.lat(),z.lng(),z.radius());
    }
    @PostMapping("/zones/{id}")
    public void toggle(@AuthenticationPrincipal Identity me,@PathVariable UUID id){
        if(db.update("update geofences set enabled=not enabled where owner_id=? and id=?",me.id(),id)>0)
            db.update("delete from geofence_events where zone_id=?",id);
    }
    @DeleteMapping("/zones/{id}")
    public void deleteZone(@AuthenticationPrincipal Identity me,@PathVariable UUID id){
        db.update("delete from geofences where id=? and owner_id=?",id,me.id());
    }
    @PostMapping("/circles")
    public void circle(@AuthenticationPrincipal Identity me,@Valid @RequestBody Circle c){
        db.update("insert into circles(owner_id,name) values(?,?)",me.id(),c.name());
    }
    @DeleteMapping("/circles/{id}/{member}")
    public void leave(@AuthenticationPrincipal Identity me,@PathVariable UUID id,@PathVariable String member){
        var owner=db.queryForList("select owner_id from circles where id=?",String.class,id);
        require(!owner.isEmpty() && (member.equals(me.id())||owner.getFirst().equals(me.id())));
        if(member.equals(owner.getFirst())) db.update("delete from circles where id=? and owner_id=?",id,me.id());
        else if(db.update("delete from circle_members where circle_id=? and member_id=?",id,member)>0){
            db.update("update sharing_permissions set revoked_at=now() where viewer_id=? and device_id in (select id from devices where owner_id=?)",owner.getFirst(),member);
            tracking.refresh(owner.getFirst()); tracking.refresh(member);
        }
    }
    @PostMapping("/read")
    public void read(@AuthenticationPrincipal Identity me){db.update("update notifications set read_at=now() where owner_id=? and read_at is null",me.id());}
    @PostMapping("/contacts")
    public void contact(@AuthenticationPrincipal Identity me,@Valid @RequestBody Contact c){
        if(c.trusted())require(db.update("""
            insert into emergency_contacts(owner_id,contact_id) select ?,? where exists(
             select 1 from authorized a join devices d on d.id=a.device_id where (d.owner_id=? and a.viewer_id=?) or (d.owner_id=? and a.viewer_id=?))
             on conflict do nothing
            """,me.id(),c.id(),me.id(),c.id(),c.id(),me.id())==1);
        else db.update("delete from emergency_contacts where owner_id=? and contact_id=?",me.id(),c.id());
    }
    @PostMapping("/sos")
    public void sos(@AuthenticationPrincipal Identity me,@Valid @RequestBody Emergency e){
        tracking.lock(me,me.device()); fresh(e.point().recordedAt());
        var contacts=db.queryForList("select contact_id from emergency_contacts where owner_id=?",String.class,me.id());
        require(!contacts.isEmpty());
        for(String contact:contacts){
            db.update("insert into sos_events(device_id,viewer_id,lat,lng,expires_at) values(?,?,?,?,now()+interval '15 minutes')",me.device(),contact,e.point().lat(),e.point().lng());
            tracking.notify(contact,"SOS from "+me.name()+". Open Alerts for the location.");
            events.publishEvent(new Refresh(contact,"SOS · Open LiveTrack for the location",null));
            if(e.live())db.update("""
                insert into sharing_permissions(device_id,viewer_id,expires_at) values(?,?,now()+interval '15 minutes')
                on conflict(device_id,viewer_id) do update set created_at=now(),revoked_at=null,allow_alerts=false,allow_history=false,
                expires_at=case when sharing_permissions.revoked_at is null then greatest(excluded.expires_at,sharing_permissions.expires_at) else excluded.expires_at end
                """,me.device(),contact);
        }
        if(e.live()){
            require(db.update("update devices set active_until=case when active and active_until is null then null else now()+interval '15 minutes' end, active=true where id=? and not paused",me.device())==1);
            tracking.insert(me,e.point());
        }
        tracking.audit(me,"SOS");
    }
    @DeleteMapping(value="/account")
    @Transactional(rollbackFor=Exception.class)
    public void delete(@AuthenticationPrincipal Identity me) throws FirebaseAuthException {
        db.queryForList("select id from devices where owner_id=?",UUID.class,me.id()).forEach(tracking::viewers);
        db.update("delete from users where id=?",me.id());
        verifier.delete(me.id());
    }
}
