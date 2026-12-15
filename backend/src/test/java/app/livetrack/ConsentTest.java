package app.livetrack;

import app.livetrack.security.*;
import app.livetrack.websocket.Realtime;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.messaging.simp.stomp.*;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties="livetrack.require-https=false") @AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named="LIVETRACK_TEST_DB",matches="true")
@Transactional
class ConsentTest {
    @Autowired MockMvc mock;
    @Autowired JdbcTemplate db;
    @MockitoBean app.livetrack.service.Plans plans;
    @Test void reportIsPaidAndScopedToTheSignedInDevice() throws Exception {
        mock.perform(get("/api/report").header("Authorization","Bearer owner")).andExpect(status().isForbidden());
        when(plans.active("owner")).thenReturn(true);
        when(plans.active("other")).thenReturn(true);
        send("owner","sharing","{\"active\":true,\"days\":7}");
        send("owner","position","{\"lat\":10,\"lng\":20,\"recordedAt\":\""+Instant.now()+"\"}");
        mock.perform(get("/api/report").header("Authorization","Bearer owner")).andExpect(jsonPath("$.samples").value(1));
        mock.perform(get("/api/report").header("Authorization","Bearer other")).andExpect(jsonPath("$.samples").value(0));
    }
    @MockitoBean Verifier verifier;
    private final Map<String,Identity> users=new HashMap<>();
    @BeforeEach void setup() throws Exception {
        for(String uid:List.of("owner","viewer","other")){
            var user=new Identity(uid,uid,uid+"@example.com",null,UUID.randomUUID());
            users.put(uid,user);
            db.update("insert into users(id,name,email) values(?,?,?)",uid,uid,user.email());
            db.update("insert into devices(id,owner_id,name,model,proof) values(?,?,?,?,?)",user.device(),uid,"Phone","Android",uid);
            when(verifier.verify("Bearer "+uid,null,false)).thenReturn(user);
        }
        when(verifier.verify(null,null,false)).thenThrow(new SecurityException());
    }
    private void send(String uid,String path,String json) throws Exception{
        mock.perform(post("/api/"+path).header("Authorization","Bearer "+uid).contentType("application/json").content(json)).andExpect(status().isOk());
    }
    private void people(String uid,int count) throws Exception{
        mock.perform(get("/api/state").header("Authorization","Bearer "+uid)).andExpect(status().isOk()).andExpect(jsonPath("$.people.length()").value(count));
    }
    @Test void accessRequiresCurrentConsent() throws Exception{
        mock.perform(get("/api/state")).andExpect(status().isUnauthorized());
        send("viewer","invite","{\"address\":\"owner@example.com\"}");
        people("viewer",0);
        var request=db.queryForObject("select id from sharing_requests where viewer_id='viewer'",UUID.class);
        String answer="{\"id\":\""+request+"\",\"accept\":true,\"minutes\":60}";
        mock.perform(post("/api/answer").header("Authorization","Bearer other").contentType("application/json").content(answer)).andExpect(status().isBadRequest());
        send("owner","answer",answer);
        send("owner","position","{\"lat\":10,\"lng\":20,\"recordedAt\":\""+Instant.now()+"\"}");
        people("viewer",1);people("other",0);
        mock.perform(get("/api/state").header("Authorization","Bearer viewer")).andExpect(jsonPath("$.people[0].lat").value(10.0));
        mock.perform(delete("/api/devices/"+users.get("owner").device()).header("Authorization","Bearer other")).andExpect(status().isBadRequest());
        send("owner","pause","{}");
        people("viewer",0);
        send("owner","resume","{}");
        people("viewer",1);
        send("owner","sharing","{\"active\":false,\"days\":0}");
        people("viewer",0);
        send("owner","position","{\"lat\":3,\"lng\":2,\"recordedAt\":\""+Instant.now()+"\"}");
        assertEquals(0,db.queryForObject("select count(*) from location_updates where device_id=?",Integer.class,users.get("owner").device()));
        send("owner","sharing","{\"active\":true,\"days\":0}");
        people("viewer",0);
    }
    @Test void separateHistoryAndAlertConsent() throws Exception{
        send("owner","sharing","{\"active\":true,\"days\":7,\"alerts\":true}");
        send("viewer","zones","{\"name\":\"Work\",\"lat\":10,\"lng\":20,\"radius\":100}");
        send("viewer","invite","{\"address\":\"owner@example.com\"}");
        var id=db.queryForObject("select id from sharing_requests where viewer_id='viewer'",UUID.class);
        send("owner","answer","{\"id\":\""+id+"\",\"accept\":true,\"minutes\":60,\"history\":true,\"alerts\":true}");
        send("owner","position","{\"lat\":10,\"lng\":20,\"recordedAt\":\""+Instant.now().plusSeconds(1)+"\"}");
        send("owner","position","{\"lat\":11,\"lng\":22,\"recordedAt\":\""+Instant.now().plusSeconds(2)+"\"}");
        String path="/api/history?device="+users.get("owner").device()+"&start="+Instant.now().minusSeconds(100);
        mock.perform(get(path).header("Authorization","Bearer viewer")).andExpect(jsonPath("$.length()").value(2));
        mock.perform(get(path).header("Authorization","Bearer other")).andExpect(jsonPath("$.length()").value(0));
        assertEquals(1,db.queryForObject("select count(*) from notifications where owner_id='viewer' and body like '%left Work'",Integer.class));
        mock.perform(delete("/api/viewers/viewer").header("Authorization","Bearer owner")).andExpect(status().isOk());
        mock.perform(get(path).header("Authorization","Bearer viewer")).andExpect(jsonPath("$.length()").value(0));
    }
    @Test void pairingIsSingleUseAndDoesNotGrantAccess() throws Exception{
        String content=mock.perform(post("/api/link").header("Authorization","Bearer viewer").contentType("application/json").content("{}"))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        send("owner","redeem",content);
        mock.perform(post("/api/redeem").header("Authorization","Bearer other").contentType("application/json").content(content)).andExpect(status().isBadRequest());
        people("viewer",0);
    }
}
class SocketTest {
    @Test void onlyThePersonalQueueIsAllowed(){
        var ws=new Realtime(mock(Verifier.class),"https://localhost");
        for(String path:List.of("/topic/other","/user/queue/refresh","/queue/refresh")){
            var h=StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
            h.setDestination(path);
            h.setUser(new Identity("me","me",null,null,UUID.randomUUID()));
            var msg=MessageBuilder.createMessage(new byte[0],h.getMessageHeaders());
            if(path.equals("/user/queue/refresh"))assertSame(msg,ws.preSend(msg,null));
            else assertThrows(SecurityException.class,()->ws.preSend(msg,null));
        }
    }
}
