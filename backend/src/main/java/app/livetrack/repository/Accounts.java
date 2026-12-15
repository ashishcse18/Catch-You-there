package app.livetrack.repository;
import app.livetrack.entity.Account;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
public interface Accounts extends JpaRepository<Account,String> {
    Optional<Account> findByEmail(String email);
    Optional<Account> findByPhone(String phone);
}
