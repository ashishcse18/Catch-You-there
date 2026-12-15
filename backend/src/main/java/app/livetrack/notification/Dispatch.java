package app.livetrack.notification;
import org.springframework.stereotype.Component;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.context.annotation.Lazy;
import org.springframework.scheduling.annotation.Async;
import com.google.firebase.messaging.*;

@Component
public class Dispatch {
    public record Refresh(String owner, String title, java.util.UUID device) {}
    private final JdbcTemplate db;
    private final SimpMessagingTemplate broker;
    private final FirebaseMessaging messaging;
    public Dispatch(JdbcTemplate db,SimpMessagingTemplate broker,@Lazy FirebaseMessaging messaging){
        this.db=db; this.broker=broker; this.messaging=messaging;
    }
    @Async @TransactionalEventListener
    public void deliver(Refresh event){
        // Never send location data over a subscription that could outlive a grant.
        broker.convertAndSendToUser(event.owner(),"/queue/refresh","sync");
        if(event.title()==null)return;
        var tokens=db.queryForList("select push_token from devices where owner_id=? and revoked_at is null and push_token is not null and id=coalesce(?,id)",String.class,event.owner(),event.device());
        for(String token:tokens) {
            try {
                messaging.send(Message.builder().setToken(token)
                    .setNotification(Notification.builder().setTitle("LiveTrack").setBody(event.title()).build())
                    .setAndroidConfig(AndroidConfig.builder().setPriority(AndroidConfig.Priority.HIGH).setTtl(600000).build()).build());
            } catch(FirebaseMessagingException failure) {
                if(failure.getMessagingErrorCode()==MessagingErrorCode.UNREGISTERED)
                    db.update("update devices set push_token=null where push_token=?",token);
                else org.slf4j.LoggerFactory.getLogger(Dispatch.class).warn("Push delivery failed: {}",failure.getMessagingErrorCode());
            }
        }
    }
}
