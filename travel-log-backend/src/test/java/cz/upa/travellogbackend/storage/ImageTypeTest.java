package cz.upa.travellogbackend.storage;

import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

class ImageTypeTest {

    static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0, 0x10, 'J', 'F', 'I', 'F', 0, 1};
    static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n', 0, 0, 0, 0x0D};
    static final byte[] WEBP = "RIFF\0\0\0\0WEBP".getBytes(StandardCharsets.US_ASCII);

    @Test
    void detect_ShouldRecognizeSupportedFormats() {
        assertEquals(Optional.of(ImageType.JPEG), ImageType.detect(JPEG));
        assertEquals(Optional.of(ImageType.PNG), ImageType.detect(PNG));
        assertEquals(Optional.of(ImageType.WEBP), ImageType.detect(WEBP));
    }

    @Test
    void detect_ShouldRejectOtherContent() {
        assertTrue(ImageType.detect("GIF89a......".getBytes(StandardCharsets.US_ASCII)).isEmpty());
        assertTrue(ImageType.detect("<script>alert(1)</script>".getBytes(StandardCharsets.US_ASCII)).isEmpty());
        assertTrue(ImageType.detect(new byte[0]).isEmpty());
    }

    @Test
    void fromExtension_ShouldMapStoredFileNames() {
        assertEquals(Optional.of(ImageType.JPEG), ImageType.fromExtension("users/1/trips/2/abc.jpg"));
        assertEquals(Optional.of(ImageType.WEBP), ImageType.fromExtension("ABC.WEBP"));
        assertTrue(ImageType.fromExtension("notes.txt").isEmpty());
    }
}
