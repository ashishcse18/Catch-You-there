package app.livetrack.util;
import java.util.*;
import java.security.*;
import java.nio.charset.StandardCharsets;
public final class Secrets {
    private static final SecureRandom random = new SecureRandom();
    public static String token(){
        byte[] bytes=new byte[32];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
    public static String digest(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch(NoSuchAlgorithmException impossible){ throw new IllegalStateException(impossible); }
    }
}
