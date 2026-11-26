package cz.upa.travellogbackend.storage;

import java.util.Arrays;
import java.util.Optional;

/*
povolené formáty obrázků
formát se určuje podle prvních bajtů souboru (magic numbers), ne podle přípony
nebo hlavičky Content-Type, které může klient podvrhnout
*/
public enum ImageType {
    JPEG("image/jpeg", "jpg"),
    PNG("image/png", "png"),
    WEBP("image/webp", "webp");

    private final String contentType;
    private final String extension;

    ImageType(String contentType, String extension) {
        this.contentType = contentType;
        this.extension = extension;
    }

    public String getContentType() { return contentType; }
    public String getExtension() { return extension; }

    // rozpozná formát podle začátku souboru (stačí prvních 12 bajtů)
    public static Optional<ImageType> detect(byte[] header) {
        if (header.length >= 3 && (header[0] & 0xFF) == 0xFF && (header[1] & 0xFF) == 0xD8 && (header[2] & 0xFF) == 0xFF) {
            return Optional.of(JPEG);
        }
        if (header.length >= 8 && Arrays.equals(Arrays.copyOf(header, 8),
                new byte[]{(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'})) {
            return Optional.of(PNG);
        }
        if (header.length >= 12 && header[0] == 'R' && header[1] == 'I' && header[2] == 'F' && header[3] == 'F'
                && header[8] == 'W' && header[9] == 'E' && header[10] == 'B' && header[11] == 'P') {
            return Optional.of(WEBP);
        }
        return Optional.empty();
    }

    // typ obsahu podle přípony uloženého souboru (pro odpověď při stahování)
    public static Optional<ImageType> fromExtension(String fileName) {
        String lower = fileName.toLowerCase();
        return Arrays.stream(values()).filter(t -> lower.endsWith("." + t.extension)).findFirst();
    }
}
