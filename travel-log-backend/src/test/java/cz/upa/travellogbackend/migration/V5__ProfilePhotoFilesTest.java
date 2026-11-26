package cz.upa.travellogbackend.migration;

import org.junit.jupiter.api.Test;

import java.util.Base64;

import static org.junit.jupiter.api.Assertions.*;

class V5__ProfilePhotoFilesTest {

    @Test
    void decodeDataUrl_ShouldReturnImageBytes() {
        byte[] image = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 1, 2, 3};
        String dataUrl = "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(image);
        assertArrayEquals(image, V5__ProfilePhotoFiles.decodeDataUrl(dataUrl));
    }

    @Test
    void decodeDataUrl_ShouldRejectInvalidData() {
        assertNull(V5__ProfilePhotoFiles.decodeDataUrl("https://example.com/avatar.jpg"));
        assertNull(V5__ProfilePhotoFiles.decodeDataUrl("data:image/jpeg;base64"));
        assertNull(V5__ProfilePhotoFiles.decodeDataUrl("data:image/jpeg;base64,***not base64***"));
    }
}
