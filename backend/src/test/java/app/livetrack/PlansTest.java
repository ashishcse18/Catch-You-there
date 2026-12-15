package app.livetrack;
import app.livetrack.service.Plans;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import java.time.Instant;
import static org.junit.jupiter.api.Assertions.*;

class PlansTest {
    @Test void refusesMissingExpiredRefundedOrSandboxPurchases() throws Exception {
        var mapper=new ObjectMapper();
        var now=Instant.parse("2026-01-01T00:00:00Z");
        var subscriber=mapper.createObjectNode();
        assertFalse(Plans.valid(subscriber,now));
        var plan=subscriber.putObject("entitlements").putObject("plus");
        plan.put("product_identifier","monthly").put("expires_date",now.plusSeconds(60).toString());
        var billing=subscriber.putObject("subscriptions").putObject("monthly");
        billing.put("is_sandbox",false);
        assertTrue(Plans.valid(subscriber,now));
        assertFalse(Plans.valid(subscriber,now.plusSeconds(60)));
        billing.put("is_sandbox",true);
        assertFalse(Plans.valid(subscriber,now));
        billing.put("is_sandbox",false).put("refunded_at",now.toString());
        assertFalse(Plans.valid(subscriber,now));
    }
}
