package app.livetrack.security;
import java.security.Principal;
import java.util.UUID;

public record Identity(String id, String name, String email, String phone, UUID device) implements Principal {
    public String getName(){ return id; }
}
