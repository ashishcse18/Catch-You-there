package app.livetrack.exception;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.dao.DataIntegrityViolationException;
@RestControllerAdvice
public class Conflict {
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Void> conflict(){return ResponseEntity.status(409).build();}
}
