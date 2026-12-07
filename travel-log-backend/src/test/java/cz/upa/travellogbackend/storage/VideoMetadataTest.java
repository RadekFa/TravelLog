package cz.upa.travellogbackend.storage;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;

class VideoMetadataTest {

    private static final String GPS = "+50.0875+014.4213/";
    private static final byte[] XMP_UUID = {
            (byte) 0xBE, 0x7A, (byte) 0xCF, (byte) 0xCB, (byte) 0x97, (byte) 0xA9, 0x42, (byte) 0xE8,
            (byte) 0x9C, 0x71, (byte) 0x99, (byte) 0x94, (byte) 0x91, (byte) 0xE3, (byte) 0xAF, (byte) 0xAC};

    @TempDir
    Path root;

    private static byte[] box(String type, byte[]... children) {
        ByteArrayOutputStream content = new ByteArrayOutputStream();
        for (byte[] child : children) content.writeBytes(child);
        return ByteBuffer.allocate(8 + content.size()).putInt(8 + content.size())
                .put(type.getBytes(StandardCharsets.ISO_8859_1)).put(content.toByteArray()).array();
    }

    private static byte[] text(String value) {
        return value.getBytes(StandardCharsets.ISO_8859_1);
    }

    private static byte[] concat(byte[]... parts) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        for (byte[] part : parts) out.writeBytes(part);
        return out.toByteArray();
    }

    // video jako z telefonu: poloha v moov/udta (©xyz), moov/meta (Apple), v trak/udta a v XMP v kořeni
    private static byte[] phoneVideo() {
        return concat(
                box("ftyp", text("qt  "), new byte[4]),
                box("moov",
                        box("mvhd", text("movie-header")),
                        box("udta", box("©xyz", text(GPS))),
                        box("meta", box("keys", text("com.apple.quicktime.location.ISO6709")), box("ilst", text(GPS))),
                        box("trak", box("tkhd", text("track-header")), box("udta", text("Pixel 9 " + GPS)))),
                box("uuid", XMP_UUID, text("<x:xmpmeta>" + GPS + "</x:xmpmeta>")),
                box("mdat", text("video-frames")));
    }

    private static int indexOf(byte[] data, String needle) {
        return new String(data, StandardCharsets.ISO_8859_1).indexOf(needle);
    }

    @Test
    void strip_ShouldWipeLocationButKeepVideoDataAndSize() throws IOException {
        Path file = root.resolve("clip.mov");
        byte[] original = phoneVideo();
        Files.write(file, original);

        VideoMetadata.strip(file);
        byte[] stripped = Files.readAllBytes(file);

        assertEquals(original.length, stripped.length, "velikost se nemění, odkazy na data videa platí dál");
        assertEquals(-1, indexOf(stripped, GPS), "poloha nikde v souboru nezůstala");
        assertEquals(-1, indexOf(stripped, "Pixel 9"));
        assertEquals(-1, indexOf(stripped, "udta"));
        assertEquals(-1, indexOf(stripped, "xmpmeta"));
        // hlavičky filmu a stopy i samotná data videa zůstala na stejném místě
        for (String kept : new String[] {"ftypqt  ", "moov", "movie-header", "trak", "track-header", "mdatvideo-frames"}) {
            assertEquals(indexOf(original, kept), indexOf(stripped, kept), kept);
        }
    }

    @Test
    void strip_ShouldLeaveDamagedFileUntouched() throws IOException {
        Path file = root.resolve("broken.mp4");
        // box moov hlásí větší velikost, než má soubor
        byte[] broken = concat(box("ftyp", text("isom")), ByteBuffer.allocate(8).putInt(999).put(text("moov")).array(), text("udta" + GPS));
        Files.write(file, broken);

        VideoMetadata.strip(file);

        assertArrayEquals(broken, Files.readAllBytes(file));
    }

    @Test
    void storeMedia_ShouldStripUploadedVideo() throws IOException {
        FileStorageService storage = new FileStorageService(root.toString());
        MockMultipartFile upload = new MockMultipartFile("files", "clip.mov", "video/quicktime", phoneVideo());

        FileStorageService.StoredMedia stored = storage.storeMedia(upload, "users/1/trips/2", 100, 10_000);

        byte[] saved = Files.readAllBytes(root.resolve(stored.path()));
        assertEquals("video/quicktime", stored.contentType());
        assertEquals(-1, indexOf(saved, GPS));
        assertTrue(indexOf(saved, "video-frames") > 0);
    }
}
