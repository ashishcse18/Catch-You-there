package app.livetrack.security;
import org.springframework.context.annotation.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.web.*;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.http.HttpMethod;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.util.List;

@Configuration
public class HttpSecurityConfig {
    @Bean SecurityFilterChain chain(HttpSecurity http, Verifier verifier,Limit limit,
        @Value("${livetrack.require-https}") boolean secure) throws Exception {
        return http.csrf(c->c.disable()).sessionManagement(s->s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(a->a.requestMatchers(HttpMethod.GET,"/ws","/v3/api-docs/**","/swagger-ui/**","/swagger-ui.html").permitAll()
              .requestMatchers("/api/**").hasRole("USER").anyRequest().denyAll())
            .addFilterBefore(new OncePerRequestFilter(){
                protected void doFilterInternal(HttpServletRequest req,HttpServletResponse res,FilterChain next) throws ServletException,IOException {
                    if(secure && !req.isSecure()){ res.setStatus(403); return; }
                    if(!limit.allow("ip-"+req.getRemoteAddr(),300)){res.setStatus(429);return;}
                    if(req.getRequestURI().startsWith("/api/")){
                        Identity who;
                        var path=req.getRequestURI();
                        try {
                            who=verifier.verify(req.getHeader("Authorization"),req.getHeader("X-Device-Key"),path.equals("/api/register") && req.getMethod().equals("POST"));
                        } catch(Exception failure){res.setStatus(401);return;}
                        if((path.matches("/api/(invite|link|redeem|sos|ring|register)") && !limit.allow("sensitive-"+who.id(),10)) ||
                            !limit.allow("api-"+who.id(),180)){res.setStatus(429);return;}
                        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(who,null,List.of(new SimpleGrantedAuthority("ROLE_USER"))));
                    }
                    next.doFilter(req,res);
                }
            },UsernamePasswordAuthenticationFilter.class).build();
    }
}
