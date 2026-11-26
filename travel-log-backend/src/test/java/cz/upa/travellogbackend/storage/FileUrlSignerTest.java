package cz.upa.travellogbackend.storage;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.junit.jupiter.api.Assertions.*;

class FileUrlSignerTest {

    private static final String SECRET = "test-secret-for-signing-file-urls-123";
    private static final Instant NOW = Instant.parse("2026-11-26T10:15:00Z");
    private static final String PATH = "users/1/trips/2/photo.jpg";

    private final FileUrlSigner signer = new FileUrlSigner(SECRET, 60, Clock.fixed(NOW, ZoneOffset.UTC));

    // rozloží vygenerovaný odkaz na části, které posílá prohlížeč
    private record Parsed(String path, long expires, String sig) {}

    private Parsed parse(String url) {
        String[] parts = url.substring(FileUrlSigner.URL_PREFIX.length()).split("\\?expires=|&sig=");
        return new Parsed(parts[0], Long.parseLong(parts[1]), parts[2]);
    }

    @Test
    void signedUrl_ShouldBeValidForSamePath() {
        Parsed url = parse(signer.signedUrl(PATH));
        assertEquals(PATH, url.path());
        assertTrue(signer.isValid(url.path(), url.expires(), url.sig()));
    }

    @Test
    void signedUrl_ShouldStayTheSameWithinOneWindow() {
        FileUrlSigner later = new FileUrlSigner(SECRET, 60, Clock.fixed(NOW.plusSeconds(20 * 60), ZoneOffset.UTC));
        assertEquals(signer.signedUrl(PATH), later.signedUrl(PATH));
    }

    @Test
    void isValid_ShouldRejectSignatureForOtherFile() {
        Parsed url = parse(signer.signedUrl(PATH));
        assertFalse(signer.isValid("users/2/trips/9/other.jpg", url.expires(), url.sig()));
    }

    @Test
    void isValid_ShouldRejectProlongedExpiry() {
        Parsed url = parse(signer.signedUrl(PATH));
        assertFalse(signer.isValid(url.path(), url.expires() + 3600, url.sig()));
    }

    @Test
    void isValid_ShouldRejectExpiredUrl() {
        Parsed url = parse(signer.signedUrl(PATH));
        FileUrlSigner afterExpiry = new FileUrlSigner(SECRET, 60, Clock.fixed(Instant.ofEpochSecond(url.expires() + 1), ZoneOffset.UTC));
        assertFalse(afterExpiry.isValid(url.path(), url.expires(), url.sig()));
    }

    @Test
    void isValid_ShouldRejectUrlSignedWithDifferentSecret() {
        FileUrlSigner other = new FileUrlSigner("a-completely-different-secret-value", 60, Clock.fixed(NOW, ZoneOffset.UTC));
        Parsed url = parse(other.signedUrl(PATH));
        assertFalse(signer.isValid(url.path(), url.expires(), url.sig()));
    }
}
