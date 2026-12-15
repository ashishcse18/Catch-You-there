package app.livetrack.security;
import com.google.firebase.auth.*;
import app.livetrack.util.Secrets;
import org.springframework.context.annotation.Lazy;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import java.util.*;

@Service
public class Verifier {
    private final FirebaseAuth auth;
    private final JdbcTemplate db;
    public Verifier(@Lazy FirebaseAuth auth,JdbcTemplate db){this.auth=auth; this.db=db;}

    public Identity verify(String bearer,String proof,boolean registration) throws FirebaseAuthException {
        if (bearer==null || !bearer.startsWith("Bearer ") || proof==null || !proof.matches("[0-9a-f]{64}"))
            throw new SecurityException();
        var token=auth.verifyIdToken(bearer.substring(7),true);
        String email=token.isEmailVerified() && token.getEmail()!=null ? token.getEmail().toLowerCase(Locale.ROOT) : null;
        String phone=(String)token.getClaims().get("phone_number");
        if(email==null && phone==null) throw new SecurityException();
        var uid=token.getUid();
        var device=db.queryForList("select id from devices where owner_id=? and proof=? and revoked_at is null", UUID.class,uid,Secrets.digest(proof));
        if(device.isEmpty()){
            var authenticated=(Number)token.getClaims().get("auth_time");
            if(!registration || authenticated==null || authenticated.longValue()<System.currentTimeMillis()/1000-600) throw new SecurityException();
        }
        String name=token.getName()==null || token.getName().isBlank() ? "LiveTrack member":token.getName();
        return new Identity(uid,name,email,phone,device.isEmpty()?null:device.getFirst());
    }
    public void delete(String id) throws FirebaseAuthException { auth.deleteUser(id); }
}
