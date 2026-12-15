package app.livetrack.scheduler;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
@Component
public class Retention {
    private final JdbcTemplate db;
    public Retention(JdbcTemplate db){this.db=db;}
    @Scheduled(fixedDelay=60000)
    public void purge(){
        db.update("update devices set active=false,paused=false,active_until=null where active_until<=now()");
        db.update("delete from location_updates l using devices d where l.device_id=d.id and not d.active");
        for(String table: new String[]{"location_history","sos_events","pairing_tokens","sharing_requests","sharing_permissions"})
            db.update("delete from "+table+" where expires_at<=now()");
        db.update("delete from location_updates where recorded_at<now()-interval '24 hours'");
        db.update("delete from geofence_events where not exists(select 1 from authorized p join geofences z on p.viewer_id=z.owner_id where p.device_id=geofence_events.device_id and z.id=zone_id and p.allow_alerts)");
        db.update("delete from notifications where created_at<now()-interval '30 days'");
        db.update("delete from audit_logs where created_at<now()-interval '90 days'");
    }
}
