package app.livetrack.security;
import java.util.concurrent.*;
import org.springframework.stereotype.Component;
import org.springframework.scheduling.annotation.Scheduled;

@Component
public class Limit {
    private final ConcurrentHashMap<String,Integer> counts=new ConcurrentHashMap<>();
    @Scheduled(fixedRate=60000) public void clear(){counts.clear();}
    public boolean allow(String key,int max){ return counts.merge(key,1,Integer::sum)<=max; }
}
