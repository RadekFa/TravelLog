package cz.upa.travellogbackend.storage;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Clock;
import java.util.Base64;

/*
vytváří a ověřuje podepsané odkazy na soubory v úložišti
obrázek v HTML nemůže poslat JWT token, proto API vrací odkaz s časem platnosti a HMAC podpisem
odkaz dostane jen ten, kdo má k souboru přístup; bez znalosti tajného klíče ho nelze vyrobit ani prodloužit
platnost je zaokrouhlená na celá okna, takže se odkaz během okna nemění a prohlížeč může obrázek cachovat
*/
@Component
public class FileUrlSigner {

    public static final String URL_PREFIX = "/api/files/";

    private final SecretKeySpec key;
    private final long windowSeconds;
    private final Clock clock;

    @Autowired
    public FileUrlSigner(@Value("${app.storage.url-secret}") String secret,
                         @Value("${app.storage.url-validity-minutes}") long validityMinutes) {
        this(secret, validityMinutes, Clock.systemUTC());
    }

    // konstruktor s hodinami pro testy
    FileUrlSigner(String secret, long validityMinutes, Clock clock) {
        this.key = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        this.windowSeconds = validityMinutes * 60;
        this.clock = clock;
    }

    // odkaz platí do konce následujícího okna, tedy alespoň jedno celé okno
    public String signedUrl(String relativePath) {
        long now = clock.instant().getEpochSecond();
        long expires = (now / windowSeconds + 2) * windowSeconds;
        return URL_PREFIX + relativePath + "?expires=" + expires + "&sig=" + sign(relativePath, expires);
    }

    public boolean isValid(String relativePath, long expires, String signature) {
        if (signature == null || expires < clock.instant().getEpochSecond()) {
            return false;
        }
        byte[] expected = sign(relativePath, expires).getBytes(StandardCharsets.UTF_8);
        // porovnání v konstantním čase, aby podpis nešlo uhodnout podle doby odpovědi
        return MessageDigest.isEqual(expected, signature.getBytes(StandardCharsets.UTF_8));
    }

    private String sign(String relativePath, long expires) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(key);
            byte[] digest = mac.doFinal((relativePath + "|" + expires).getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("HMAC not available", e);
        }
    }
}
