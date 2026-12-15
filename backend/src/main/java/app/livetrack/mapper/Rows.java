package app.livetrack.mapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import java.util.*;
import java.util.regex.Pattern;
@Component
public class Rows {
    private final JdbcTemplate db;
    private static final Pattern WORD=Pattern.compile("_([a-z])");
    public Rows(JdbcTemplate db){this.db=db;}
    public List<Map<String,Object>> list(String sql,Object... args) {
        return db.query(sql,(rs,i)->{
            Map<String,Object> row=new LinkedHashMap<>();
            var meta=rs.getMetaData();
            for(int j=1;j<=meta.getColumnCount();j++){
                String label=WORD.matcher(meta.getColumnLabel(j)).replaceAll(m->m.group(1).toUpperCase(Locale.ROOT));
                row.put(label,rs.getObject(j));
            }
            return row;
        },args);
    }
}
