package app.livetrack.config;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class ApiDocs {
    @Bean
    OpenAPI liveTrackApi() {
        var firebase = new SecurityScheme().type(SecurityScheme.Type.HTTP)
            .scheme("bearer").bearerFormat("Firebase ID token");
        var device = new SecurityScheme().type(SecurityScheme.Type.APIKEY)
            .in(SecurityScheme.In.HEADER).name("X-Device-Key");
        return new OpenAPI()
            .info(new Info().title("LiveTrack").version("1.0")
                .description("All location reads require ownership or an active sharing permission."))
            .components(new Components().addSecuritySchemes("firebase", firebase)
                .addSecuritySchemes("device", device))
            .addSecurityItem(new SecurityRequirement().addList("firebase").addList("device"));
    }
}
