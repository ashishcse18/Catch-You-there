package app.livetrack.entity;
import jakarta.persistence.*;

@Entity @Table(name="users")
public class Account {
    @Id @Column(length=128) public String id;
    public String name;
    public String email;
    public String phone;
    public Account() {}
}
