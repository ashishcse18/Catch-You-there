package app.livetrack.dto;
import jakarta.validation.constraints.*;
import java.time.*;
import java.util.*;
public class Commands {
    public record Register(@NotBlank @Size(max=80) String name,@NotBlank @Size(max=100) String model,@Size(max=4096) String push) {}
    public record Invite(@NotBlank @Size(max=254) String address,UUID circle) {}
    public record Link(UUID circle) {}
    public record Redeem(@NotBlank @Size(max=100) String token) {}
    public record Answer(@NotNull UUID id,boolean accept,@Min(1) @Max(43200) int minutes,boolean history,boolean alerts) {}
    public record Share(boolean active,int days,boolean alerts) {}
    public record Point(@NotNull @DecimalMin("-90") @DecimalMax("90") Double lat,
                        @NotNull @DecimalMin("-180") @DecimalMax("180") Double lng,
                        @PositiveOrZero Float accuracy,Float altitude,Float speed,Float heading,
                        @Min(0) @Max(100) Integer battery,@NotNull Instant recordedAt) {}
    public record Zone(@NotBlank @Size(max=50) String name,@DecimalMin("-90") @DecimalMax("90") double lat,
                      @DecimalMin("-180") @DecimalMax("180") double lng,@Min(50) @Max(5000) int radius) {}
    public record Circle(@NotBlank @Size(max=50) String name) {}
    public record Contact(@NotBlank @Size(max=128) String id, boolean trusted) {}
    public record Emergency(@jakarta.validation.Valid @NotNull Point point,boolean live) {}
}
