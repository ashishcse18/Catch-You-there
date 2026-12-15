package app.livetrack.websocket;
import org.springframework.context.annotation.Configuration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.messaging.*;
import org.springframework.messaging.simp.config.*;
import org.springframework.messaging.simp.stomp.*;
import org.springframework.messaging.support.*;
import org.springframework.web.socket.config.annotation.*;
import app.livetrack.security.*;

@Configuration @EnableWebSocketMessageBroker
public class Realtime implements WebSocketMessageBrokerConfigurer, ChannelInterceptor {
    private final Verifier verifier;
    private final String origin;
    public Realtime(Verifier verifier,@Value("${livetrack.origin}") String origin){this.verifier=verifier;this.origin=origin;}
    public void registerStompEndpoints(StompEndpointRegistry registry){registry.addEndpoint("/ws").setAllowedOrigins(origin);}
    public void configureMessageBroker(MessageBrokerRegistry broker){broker.enableSimpleBroker("/queue");broker.setUserDestinationPrefix("/user");}
    public void configureClientInboundChannel(ChannelRegistration channel){channel.interceptors(this);}
    public Message<?> preSend(Message<?> msg, MessageChannel channel){
        var h=MessageHeaderAccessor.getAccessor(msg,StompHeaderAccessor.class);
        if(h==null) throw new SecurityException();
        var command=h.getCommand();
        if(command==null && h.isHeartbeat()) return msg;
        if(command==StompCommand.CONNECT || command==StompCommand.STOMP){
            try {h.setUser(verifier.verify(h.getFirstNativeHeader("Authorization"),h.getFirstNativeHeader("X-Device-Key"),false));}
            catch(Exception bad){throw new SecurityException("Authentication required");}
        } else if(command==StompCommand.SUBSCRIBE){
            if(!(h.getUser() instanceof Identity) || !"/user/queue/refresh".equals(h.getDestination()))throw new SecurityException();
        } else if(command!=StompCommand.DISCONNECT && command!=StompCommand.UNSUBSCRIBE) throw new SecurityException();
        return msg;
    }
}
