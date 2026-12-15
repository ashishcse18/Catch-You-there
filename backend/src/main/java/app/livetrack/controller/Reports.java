package app.livetrack.controller;
import app.livetrack.security.Identity;
import app.livetrack.service.Plans;
import app.livetrack.mapper.Rows;
import java.util.Map;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class Reports {
    private final Plans plans;
    private final Rows rows;
    public Reports(Plans plans,Rows rows){ this.plans=plans; this.rows=rows; }
    @GetMapping("/plan")
    public Map<String,Object> plan(@AuthenticationPrincipal Identity me){
        return Map.of("enabled",plans.enabled(),"customer",plans.customer(me.id()),"active",plans.active(me.id()));
    }
    @GetMapping("/report")
    public Map<String,Object> report(@AuthenticationPrincipal Identity me){
        if(!plans.active(me.id()))throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        return rows.list("""
            with fixes as (
                select lat,lng,recorded_at,lag(lat) over w prev_lat,lag(lng) over w prev_lng,
                       lag(recorded_at) over w prev_at
                from location_history h join devices d on d.id=h.device_id
                where d.owner_id=? and d.id=? and d.revoked_at is null and h.expires_at>now()
                  and h.recorded_at>=now()-interval '30 days'
                window w as (order by recorded_at)
            )
            select count(*) samples,count(distinct (recorded_at at time zone 'UTC')::date) days,
                coalesce(sum(6371*acos(least(1,greatest(-1,
                    sin(radians(lat))*sin(radians(prev_lat))+cos(radians(lat))*cos(radians(prev_lat))*cos(radians(lng-prev_lng))
                )))) filter(where recorded_at-prev_at<=interval '5 minutes'),0) km
            from fixes
            """,me.id(),me.device()).getFirst();
    }
}
