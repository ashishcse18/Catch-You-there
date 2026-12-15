package app.livetrack.validation;
import java.time.Instant;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
public class Checks {
    public static void require(boolean valid){
        if(!valid) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    }
    public static void fresh(Instant at){
        require(at.isAfter(Instant.now().minusSeconds(180)) && at.isBefore(Instant.now().plusSeconds(15)));
    }
    public static double metres(double lat,double lng,double x,double y) {
        double a=Math.pow(Math.sin(Math.toRadians(lat-x)/2),2)+Math.cos(Math.toRadians(lat))*Math.cos(Math.toRadians(x))*Math.pow(Math.sin(Math.toRadians(lng-y)/2),2);
        return 12742000*Math.asin(Math.min(1,Math.sqrt(a)));
    }
}
