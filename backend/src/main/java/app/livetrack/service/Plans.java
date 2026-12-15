package app.livetrack.service;

import app.livetrack.util.Secrets;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;
import java.time.Instant;

@Service
public class Plans {
    private final String key;
    private final RestClient client;
    public Plans(@Value("${REVENUECAT_SECRET_KEY:}") String key) {
        this.key = key;
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(3000);
        factory.setReadTimeout(5000);
        client = RestClient.builder().requestFactory(factory)
            .baseUrl("https://api.revenuecat.com/v1").build();
    }
    public String customer(String uid) { return Secrets.digest("livetrack:billing:"+uid); }
    public boolean enabled(){return !key.isBlank();}
    public boolean active(String uid){
        if (!enabled()) return false;
        try {
            var result = client.get().uri("/subscribers/{id}",customer(uid))
                .headers(h -> h.setBearerAuth(key)).retrieve().body(JsonNode.class);
            return valid(result.path("subscriber"),Instant.now());
        } catch (RuntimeException unavailable) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        }
    }
    public static boolean valid(JsonNode subscriber,Instant now){
        var plan=subscriber.path("entitlements").path("plus");
        var product=plan.path("product_identifier").asText("");
        var subscription=subscriber.path("subscriptions").path(product);
        if(product.isBlank() || !subscription.isObject() || subscription.hasNonNull("refunded_at")
           || subscription.path("is_sandbox").asBoolean(true)) return false;
        for(String field:new String[]{"expires_date","grace_period_expires_date"}){
            if(plan.hasNonNull(field) && Instant.parse(plan.get(field).asText()).isAfter(now))return true;
        }
        return false;
    }
}
