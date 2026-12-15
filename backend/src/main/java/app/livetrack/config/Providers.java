package app.livetrack.config;
import com.google.firebase.*;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.messaging.FirebaseMessaging;
import org.springframework.context.annotation.*;

@Configuration
public class Providers {
    @Bean @Lazy FirebaseApp app() { return FirebaseApp.initializeApp(); }
    @Bean @Lazy FirebaseAuth auth(FirebaseApp app) {return FirebaseAuth.getInstance(app);}
    @Bean @Lazy FirebaseMessaging messaging(FirebaseApp app) {return FirebaseMessaging.getInstance(app);}
}
