package app.livetrack.service;
import app.livetrack.dto.Commands.*;
import app.livetrack.mapper.Rows;
import app.livetrack.notification.Dispatch.Refresh;
import app.livetrack.security.Identity;
import static app.livetrack.validation.Checks.*;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import java.sql.Timestamp;
import java.util.*;

@Service
public class Tracking {
    private final JdbcTemplate db;
    private final ApplicationEventPublisher events;
    private final Rows rows;
    public Tracking(JdbcTemplate db,ApplicationEventPublisher events,Rows rows){this.db=db;this.events=events;this.rows=rows;}
    public void audit(Identity me,String action){db.update("insert into audit_logs(actor,action) values(?,?)",me.id(),action);}
    public void notify(String uid,String message){
        db.update("insert into notifications(owner_id,body) values(?,?)",uid,message);
        events.publishEvent(new Refresh(uid,"You have a new LiveTrack alert",null));
    }
    public void refresh(String uid){events.publishEvent(new Refresh(uid,null,null));}
    public void viewers(UUID device){
        db.queryForList("""
            select owner_id from devices where id=? and revoked_at is null
            union select viewer_id from authorized where device_id=?
            """,String.class,device,device).forEach(this::refresh);
    }
    public void lock(Identity me,UUID device){
        require(!db.queryForList("select id from devices where id=? and owner_id=? and revoked_at is null for update",device,me.id()).isEmpty());
    }
    public void stop(Identity me,UUID device){
        lock(me,device);
        viewers(device);
        db.update("update devices set active=false,paused=false,active_until=null,alerts=false where id=?",device);
        db.update("update sharing_permissions set revoked_at=now() where device_id=? and revoked_at is null",device);
        db.update("delete from sos_events where device_id=?",device);
        db.update("delete from geofence_events where device_id=?",device);
        db.update("delete from location_updates where device_id=?",device);
        audit(me,"stop");
    }
    public void insert(Identity me,Point p){
        fresh(p.recordedAt());
        var id=me.device();
        lock(me,id);
        var at=Timestamp.from(p.recordedAt());
        int changed=db.update("""
            insert into location_updates(device_id,lat,lng,accuracy,altitude,speed,heading,battery,recorded_at)
            select id,?,?,?,?,?,?,?,? from devices where id=? and active and not paused and (active_until is null or active_until>now()) and revoked_at is null
            on conflict(device_id) do update set lat=excluded.lat,lng=excluded.lng,accuracy=excluded.accuracy,
            altitude=excluded.altitude,speed=excluded.speed,heading=excluded.heading,battery=excluded.battery,
            recorded_at=excluded.recorded_at,updated_at=now() where location_updates.recorded_at<excluded.recorded_at
            """,p.lat(),p.lng(),p.accuracy(),p.altitude(),p.speed(),p.heading(),p.battery(),at,id);
        if(changed==0)return;
        db.update("update devices set last_seen=now() where id=?",id);
        db.update("""
            insert into location_history(device_id,lat,lng,recorded_at,expires_at)
            select id,?,?,?,now()+history_days*interval '1 day' from devices where id=? and history_days>0
            """,p.lat(),p.lng(),at,id);
        for(var zone:rows.list("""
            select z.* from geofences z join authorized p on z.owner_id=p.viewer_id
            join devices d on d.id=p.device_id where d.id=? and d.alerts and p.allow_alerts and z.enabled
            """,id)){
            var zoneId=zone.get("id");
            boolean inside=metres(p.lat(),p.lng(),(double)zone.get("lat"),(double)zone.get("lng"))<=(int)zone.get("radius");
            var prior=db.queryForList("select inside from geofence_events where device_id=? and zone_id=?",Boolean.class,id,zoneId);
            if(!prior.isEmpty() && prior.getFirst()!=inside)
                notify((String)zone.get("ownerId"),me.name()+(inside?" entered ":" left ")+zone.get("name"));
            db.update("""
                insert into geofence_events(device_id,zone_id,inside) values(?,?,?)
                on conflict(zone_id,device_id) do update set inside=excluded.inside,updated_at=now()
                """,id,zoneId,inside);
        }
        viewers(id);
    }
    public Map<String,Object> state(Identity me){
        String uid=me.id();
        var data=new LinkedHashMap<String,Object>();
        data.put("uid",uid); data.put("device",me.device()); data.put("name",me.name());
        data.put("devices",rows.list("""
            select d.id,d.name,d.model,d.active,d.paused,d.active_until,d.history_days,d.alerts,d.last_seen,l.lat,l.lng,l.battery,l.recorded_at,l.accuracy
            from devices d left join location_updates l on l.device_id=d.id where d.owner_id=? and d.revoked_at is null order by d.created_at
            """,uid));
        data.put("people",rows.list("""
            select d.id,d.owner_id,u.name,l.lat,l.lng,l.accuracy,l.speed,l.battery,l.recorded_at,p.expires_at,p.allow_history,p.allow_alerts
            from authorized p join devices d on d.id=p.device_id join users u on d.owner_id=u.id
            left join location_updates l on l.device_id=d.id and l.recorded_at>=p.created_at
            where p.viewer_id=? order by u.name
            """,uid));
        data.put("viewers",rows.list("""
            select p.viewer_id id,u.name,p.expires_at,p.allow_history,p.allow_alerts from sharing_permissions p
            join users u on u.id=p.viewer_id where p.device_id=? and p.revoked_at is null and p.expires_at>now()
            """,me.device()));
        data.put("requests",rows.list("""
            select r.id,u.name,r.expires_at,c.name circle from sharing_requests r join users u on u.id=r.viewer_id
            left join circles c on c.id=r.circle_id where r.recipient_id=? and r.answered_at is null and r.expires_at>now()
            """,uid));
        data.put("circles",rows.list("""
            select distinct c.* from circles c left join circle_members m on m.circle_id=c.id
            where c.owner_id=? or m.member_id=? order by c.created_at
            """,uid,uid));
        data.put("members",rows.list("""
            select m.circle_id,m.member_id,u.name from circle_members m join circles c on c.id=m.circle_id
            join users u on u.id=m.member_id where c.owner_id=? or m.member_id=?
            """,uid,uid));
        data.put("zones",rows.list("select * from geofences where owner_id=? order by created_at",uid));
        data.put("notifications",rows.list("select id,body,read_at,created_at from notifications where owner_id=? order by created_at desc limit 100",uid));
        data.put("contacts",rows.list("select u.id,u.name from emergency_contacts e join users u on u.id=e.contact_id where e.owner_id=?",uid));
        data.put("emergencies",rows.list("""
            select s.id,u.name,s.created_at,s.expires_at,s.lat,s.lng from sos_events s join devices d on d.id=s.device_id
            join users u on u.id=d.owner_id where s.viewer_id=? and s.expires_at>now() and s.revoked_at is null
            """,uid));
        return data;
    }
}
