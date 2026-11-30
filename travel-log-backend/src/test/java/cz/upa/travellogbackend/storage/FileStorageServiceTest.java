package cz.upa.travellogbackend.storage;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;

class FileStorageServiceTest {

    @TempDir
    Path root;

    private FileStorageService storage;

    @BeforeEach
    void setUp() throws IOException {
        storage = new FileStorageService(root.toString());
    }

    private MockMultipartFile upload(String name, byte[] content) {
        return new MockMultipartFile("files", name, "image/jpeg", content);
    }

    @Test
    void storeMedia_ShouldAcceptVideoAndEnforceSizeLimits() {
        byte[] mp4 = {0, 0, 0, 0x18, 'f', 't', 'y', 'p', 'm', 'p', '4', '2', 1, 2, 3};
        byte[] mov = {0, 0, 0, 0x14, 'f', 't', 'y', 'p', 'q', 't', ' ', ' ', 1, 2, 3};
        byte[] webm = {0x1A, 0x45, (byte) 0xDF, (byte) 0xA3, 1, 2, 3, 4, 5, 6, 7, 8};

        FileStorageService.StoredMedia video = storage.storeMedia(upload("clip.jpg", mp4), "users/1/trips/2", 100, 100);
        assertTrue(video.video());
        assertEquals("video/mp4", video.contentType());
        assertTrue(video.path().endsWith(".mp4"), "extension follows the detected format, not the file name");
        assertEquals("video/quicktime", storage.storeMedia(upload("a.mov", mov), "users/1/trips/2", 100, 100).contentType());
        assertEquals("video/webm", storage.storeMedia(upload("a.webm", webm), "users/1/trips/2", 100, 100).contentType());

        FileStorageService.StoredMedia image = storage.storeMedia(upload("a.jpg", ImageTypeTest.JPEG), "users/1/trips/2", 100, 100);
        assertFalse(image.video());
        assertEquals("image/jpeg", image.contentType());

        assertThrows(IllegalArgumentException.class, () -> storage.storeMedia(upload("big.mp4", mp4), "users/1/trips/2", 100, 10));
        assertThrows(IllegalArgumentException.class, () -> storage.storeMedia(upload("big.jpg", ImageTypeTest.JPEG), "users/1/trips/2", 2, 100));
        assertThrows(IllegalArgumentException.class, () -> storage.storeMedia(upload("x.mp4", "plain text".getBytes()), "users/1/trips/2", 100, 100));
    }

    @Test
    void storeImage_ShouldSaveFileUnderGeneratedName() {
        FileStorageService.StoredFile stored = storage.storeImage(upload("my holiday.jpg", ImageTypeTest.JPEG), "users/1/trips/2");

        assertTrue(stored.path().matches("users/1/trips/2/[0-9a-f-]{36}\\.jpg"));
        assertEquals(ImageType.JPEG, stored.type());
        assertTrue(Files.isRegularFile(root.resolve(stored.path())));
        assertNotNull(storage.load(stored.path()));
    }

    @Test
    void storeImage_ShouldUseDetectedFormatInsteadOfClientName() {
        FileStorageService.StoredFile stored = storage.storeImage(upload("photo.jpg", ImageTypeTest.PNG), "users/1/trips/2");
        assertEquals(ImageType.PNG, stored.type());
        assertTrue(stored.path().endsWith(".png"));
    }

    @Test
    void storeImage_ShouldRejectFileThatIsNotAnImage() {
        MockMultipartFile fake = upload("evil.jpg", "<html>not an image</html>".getBytes(StandardCharsets.UTF_8));
        assertThrows(IllegalArgumentException.class, () -> storage.storeImage(fake, "users/1/trips/2"));
    }

    @Test
    void load_ShouldRejectPathOutsideStorageRoot() {
        assertThrows(IllegalArgumentException.class, () -> storage.load("../outside.jpg"));
        assertThrows(IllegalArgumentException.class, () -> storage.load("users/../../outside.jpg"));
    }

    @Test
    void load_ShouldReturnNullForMissingFile() {
        assertNull(storage.load("users/1/trips/2/missing.jpg"));
    }

    @Test
    void deleteAfterCommit_WithoutTransaction_ShouldDeleteDirectoryImmediately() {
        FileStorageService.StoredFile stored = storage.storeImage(upload("a.jpg", ImageTypeTest.JPEG), "users/1/trips/2");

        storage.deleteAfterCommit("users/1");

        assertFalse(Files.exists(root.resolve(stored.path())));
        assertFalse(Files.exists(root.resolve("users/1")));
    }
}
