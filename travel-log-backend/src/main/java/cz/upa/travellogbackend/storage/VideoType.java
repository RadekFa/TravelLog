package cz.upa.travellogbackend.storage;

import java.util.Arrays;
import java.util.Optional;

/*
povolené formáty videí u cest
stejně jako u obrázků se formát určuje podle prvních bajtů souboru, ne podle přípony
MP4 a MOV jsou kontejnery ISO BMFF (na 4. bajtu „ftyp“, MOV má značku „qt  “), WebM začíná hlavičkou EBML
*/
public enum VideoType {
    MP4("video/mp4", "mp4"),
    MOV("video/quicktime", "mov"),
    WEBM("video/webm", "webm");

    private final String contentType;
    private final String extension;

    VideoType(String contentType, String extension) {
        this.contentType = contentType;
        this.extension = extension;
    }

    public String getContentType() { return contentType; }
    public String getExtension() { return extension; }

    // rozpozná formát podle začátku souboru (stačí prvních 12 bajtů)
    public static Optional<VideoType> detect(byte[] header) {
        if (header.length >= 12 && header[4] == 'f' && header[5] == 't' && header[6] == 'y' && header[7] == 'p') {
            boolean quickTime = header[8] == 'q' && header[9] == 't' && header[10] == ' ' && header[11] == ' ';
            return Optional.of(quickTime ? MOV : MP4);
        }
        if (header.length >= 4 && (header[0] & 0xFF) == 0x1A && (header[1] & 0xFF) == 0x45
                && (header[2] & 0xFF) == 0xDF && (header[3] & 0xFF) == 0xA3) {
            return Optional.of(WEBM);
        }
        return Optional.empty();
    }

    // typ obsahu podle přípony uloženého souboru (pro odpověď při stahování)
    public static Optional<VideoType> fromExtension(String fileName) {
        String lower = fileName.toLowerCase();
        return Arrays.stream(values()).filter(t -> lower.endsWith("." + t.extension)).findFirst();
    }
}
