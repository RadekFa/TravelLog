package cz.upa.travellogbackend.storage;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.zip.CRC32;

import static org.junit.jupiter.api.Assertions.*;

class ImageMetadataTest {

    private static final String GPS = "GPSLatitude 50.0875 N GPSLongitude 14.4213 E";

    @TempDir
    Path root;

    private static byte[] concat(byte[]... parts) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        for (byte[] part : parts) out.writeBytes(part);
        return out.toByteArray();
    }

    private static byte[] ascii(String text) {
        return text.getBytes(StandardCharsets.ISO_8859_1);
    }

    private static boolean contains(byte[] data, String needle) {
        return new String(data, StandardCharsets.ISO_8859_1).contains(needle);
    }

    private static byte[] image(String format) throws IOException {
        BufferedImage image = new BufferedImage(16, 8, BufferedImage.TYPE_INT_RGB);
        image.setRGB(3, 3, 0x2266AA);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        assertTrue(ImageIO.write(image, format, out));
        return out.toByteArray();
    }

    private static BufferedImage read(byte[] data) throws IOException {
        return ImageIO.read(new ByteArrayInputStream(data));
    }

    // JPEG segment: FF marker, délka (včetně dvou bajtů délky), obsah
    private static byte[] segment(int marker, byte[] content) {
        return ByteBuffer.allocate(4 + content.length).put((byte) 0xFF).put((byte) marker)
                .putShort((short) (content.length + 2)).put(content).array();
    }

    // fotka jako z telefonu: EXIF s polohou, XMP, IPTC, komentář a za koncem obrázku přidaný náhled s vlastním EXIF
    private static byte[] phoneJpeg(boolean withIccProfile) throws IOException {
        byte[] plain = image("jpg");
        byte[] body = java.util.Arrays.copyOfRange(plain, 2, plain.length);
        return concat(new byte[] {(byte) 0xFF, (byte) 0xD8},
                segment(0xE1, concat(ascii("Exif\0\0"), ascii(GPS))),
                segment(0xE1, ascii("http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>" + GPS + "</x:xmpmeta>")),
                segment(0xED, ascii("Photoshop 3.0\0" + GPS)),
                segment(0xFE, ascii("pořízeno v Praze")),
                withIccProfile ? segment(0xE2, ascii("ICC_PROFILE\0barevny-profil")) : new byte[0],
                body,
                new byte[] {(byte) 0xFF, (byte) 0xD8}, segment(0xE1, concat(ascii("Exif\0\0"), ascii("thumbnail " + GPS))));
    }

    @Test
    void jpeg_ShouldDropMetadataAndKeepPicture() throws IOException {
        byte[] stripped = ImageMetadata.strip(phoneJpeg(false), ImageType.JPEG);

        assertFalse(contains(stripped, "GPS"), "poloha nikde v souboru nezůstala");
        assertFalse(contains(stripped, "xmpmeta"));
        assertFalse(contains(stripped, "Photoshop"));
        assertFalse(contains(stripped, "thumbnail"), "data za koncem obrázku se zahodí");
        assertTrue(contains(stripped, "JFIF"));
        assertTrue(contains(ImageMetadata.strip(phoneJpeg(true), ImageType.JPEG), "ICC_PROFILE"), "barevný profil zůstane");
        BufferedImage picture = read(stripped);
        assertEquals(16, picture.getWidth());
        assertEquals(8, picture.getHeight());
        assertEquals((stripped[stripped.length - 2] & 0xFF) << 8 | (stripped[stripped.length - 1] & 0xFF), 0xFFD9);
    }

    private static byte[] chunk(String type, byte[] data) {
        CRC32 crc = new CRC32();
        crc.update(ascii(type));
        crc.update(data);
        return ByteBuffer.allocate(12 + data.length).putInt(data.length).put(ascii(type)).put(data).putInt((int) crc.getValue()).array();
    }

    @Test
    void png_ShouldDropTextAndExifChunks() throws IOException {
        byte[] plain = image("png");
        int iend = plain.length - 12;
        byte[] original = concat(java.util.Arrays.copyOfRange(plain, 0, iend),
                chunk("eXIf", ascii(GPS)), chunk("tEXt", ascii("Comment\0" + GPS)), chunk("iTXt", ascii("XML:com.adobe.xmp\0\0\0\0\0" + GPS)),
                chunk("tIME", new byte[7]), java.util.Arrays.copyOfRange(plain, iend, plain.length));

        byte[] stripped = ImageMetadata.strip(original, ImageType.PNG);

        assertArrayEquals(plain, stripped, "zůstane přesně původní obrázek bez přidaných bloků");
        assertEquals(16, read(stripped).getWidth());
    }

    private static byte[] riffChunk(String type, byte[] data) {
        ByteBuffer buffer = ByteBuffer.allocate(8 + data.length + (data.length & 1)).order(ByteOrder.LITTLE_ENDIAN);
        return buffer.put(ascii(type)).putInt(data.length).put(data).array();
    }

    @Test
    void webp_ShouldDropExifAndXmpAndFixHeader() {
        byte[] vp8x = new byte[10];
        vp8x[0] = 0x0C | 0x10; // EXIF, XMP a průhlednost
        byte[] chunks = concat(riffChunk("VP8X", vp8x), riffChunk("VP8 ", ascii("obrazova-data")),
                riffChunk("EXIF", ascii(GPS)), riffChunk("XMP ", ascii("<x:xmpmeta>" + GPS + "</x:xmpmeta>")));
        byte[] original = concat(ascii("RIFF"), ByteBuffer.allocate(4).order(ByteOrder.LITTLE_ENDIAN).putInt(4 + chunks.length).array(),
                ascii("WEBP"), chunks);

        byte[] stripped = ImageMetadata.strip(original, ImageType.WEBP);

        assertFalse(contains(stripped, "GPS"));
        assertTrue(contains(stripped, "obrazova-data"));
        assertEquals(stripped.length - 8, ByteBuffer.wrap(stripped, 4, 4).order(ByteOrder.LITTLE_ENDIAN).getInt(), "velikost RIFF odpovídá");
        assertEquals(0x10, stripped[20], "zůstane jen příznak průhlednosti");
    }

    @Test
    void strip_ShouldLeaveDamagedFileUntouched() {
        byte[] truncated = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE1, 0x10, 0x00, 'E', 'x'};
        assertSame(truncated, ImageMetadata.strip(truncated, ImageType.JPEG));
        assertSame(ImageTypeTest.PNG, ImageMetadata.strip(ImageTypeTest.PNG, ImageType.PNG));
        byte[] brokenWebp = concat(ImageTypeTest.WEBP, ascii("EXIF"), new byte[] {(byte) 0xFF, 0x7F, 0, 0}, ascii(GPS));
        assertSame(brokenWebp, ImageMetadata.strip(brokenWebp, ImageType.WEBP), "délka bloku přesahuje soubor");
    }

    @Test
    void storeImage_ShouldSaveCleanedFileAndItsSize() throws IOException {
        FileStorageService storage = new FileStorageService(root.toString());
        byte[] original = phoneJpeg(false);

        FileStorageService.StoredFile stored = storage.storeImage(new MockMultipartFile("file", "a.jpg", "image/jpeg", original), "users/1/avatar");

        byte[] saved = Files.readAllBytes(root.resolve(stored.path()));
        assertFalse(contains(saved, "GPS"));
        assertEquals(saved.length, stored.size());
        assertTrue(saved.length < original.length);
    }
}
