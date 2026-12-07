package cz.upa.travellogbackend.storage;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Set;

/*
odstranění metadat z uloženého obrázku (EXIF s polohou GPS, XMP, IPTC, komentáře, čas pořízení)
- aplikace je odstraňuje už v prohlížeči překreslením přes canvas; tady jde o pojistku pro obrázek
  nahraný jinou cestou (přímo přes API)
- obrazová data se nemění, jen se vystřihnou bloky s metadaty:
  JPEG – segmenty APP1 (EXIF, XMP), APP13 (IPTC), komentáře, ostatní APPn kromě JFIF, ICC profilu
         a Adobe; zahodí se i data za koncem obrázku (přidané náhledy s vlastním EXIF, „pohyblivé fotky“)
  PNG  – bloky eXIf, tEXt, zTXt, iTXt a tIME
  WebP – bloky EXIF a XMP a jejich příznaky v hlavičce VP8X
- EXIF nese i otočení fotky; aplikace fotky před nahráním otočí sama, u jiných klientů se otočení ztratí
- poškozený nebo neobvyklý soubor zůstane beze změny
*/
final class ImageMetadata {

    private static final Set<String> PNG_METADATA = Set.of("eXIf", "tEXt", "zTXt", "iTXt", "tIME");

    private ImageMetadata() {}

    static void strip(Path file, ImageType type) throws IOException {
        byte[] original = Files.readAllBytes(file);
        byte[] cleaned = strip(original, type);
        if (cleaned != original) {
            Files.write(file, cleaned);
        }
    }

    // vrací stejné pole, pokud soubor nešlo bezpečně projít
    static byte[] strip(byte[] data, ImageType type) {
        try {
            return switch (type) {
                case JPEG -> jpeg(data);
                case PNG -> png(data);
                case WEBP -> webp(data);
            };
        } catch (RuntimeException e) {
            return data;
        }
    }

    // --- JPEG: posloupnost segmentů FF xx [délka] […], obrazová data za značkou SOS ---------------
    private static byte[] jpeg(byte[] d) {
        ByteArrayOutputStream out = new ByteArrayOutputStream(d.length);
        out.write(d, 0, 2); // SOI
        int p = 2;
        while (p < d.length) {
            if ((d[p] & 0xFF) != 0xFF) throw new IllegalStateException("Expected JPEG marker");
            int marker = d[p + 1] & 0xFF;
            if (marker == 0xFF) { // výplňový bajt před značkou
                p++;
                continue;
            }
            if (marker == 0xD9) { // EOI: konec obrázku, vše za ním se zahodí
                out.write(d, p, 2);
                return out.toByteArray();
            }
            int length = ((d[p + 2] & 0xFF) << 8) | (d[p + 3] & 0xFF);
            int end = p + 2 + length;
            if (length < 2 || end > d.length) throw new IllegalStateException("Broken JPEG segment");
            if (!isJpegMetadata(marker, d, p + 4, length - 2)) {
                out.write(d, p, end - p);
            }
            p = end;
            if (marker == 0xDA) { // SOS: za hlavičkou následují kódovaná obrazová data až po další značku
                int q = p;
                while (q + 1 < d.length && !isMarkerAfterScan(d[q], d[q + 1])) q++;
                if (q + 1 >= d.length) { // soubor bez EOI: zbytek obrazových dat ponechat
                    out.write(d, p, d.length - p);
                    return out.toByteArray();
                }
                out.write(d, p, q - p);
                p = q;
            }
        }
        return out.toByteArray();
    }

    // v obrazových datech je FF 00 escapovaný bajt a FF D0–D7 restartovací značka; jiná značka data ukončuje
    private static boolean isMarkerAfterScan(byte first, byte second) {
        int next = second & 0xFF;
        return (first & 0xFF) == 0xFF && next != 0x00 && !(next >= 0xD0 && next <= 0xD7);
    }

    private static boolean isJpegMetadata(int marker, byte[] d, int contentStart, int contentLength) {
        if (marker == 0xFE) return true; // komentář
        if (marker < 0xE0 || marker > 0xEF) return false; // nejde o aplikační segment
        if (marker == 0xE0 || marker == 0xEE) return false; // JFIF, Adobe (barevný prostor)
        // APP2 nese i barevný profil ICC, ten zůstane
        return !(marker == 0xE2 && startsWith(d, contentStart, contentLength, "ICC_PROFILE"));
    }

    // --- PNG: signatura a bloky [délka][typ][data][CRC] ----------------------------------------------
    private static byte[] png(byte[] d) {
        ByteArrayOutputStream out = new ByteArrayOutputStream(d.length);
        out.write(d, 0, 8);
        int p = 8;
        while (p + 12 <= d.length) {
            int length = ByteBuffer.wrap(d, p, 4).getInt();
            String type = new String(d, p + 4, 4, StandardCharsets.ISO_8859_1);
            long end = (long) p + 12 + length;
            if (length < 0 || end > d.length) throw new IllegalStateException("Broken PNG chunk");
            if (!PNG_METADATA.contains(type)) {
                out.write(d, p, (int) end - p);
            }
            p = (int) end;
            if (type.equals("IEND")) return out.toByteArray();
        }
        throw new IllegalStateException("PNG without IEND");
    }

    // --- WebP: kontejner RIFF s bloky [typ][délka LE][data][zarovnání na sudou délku] ------------------
    private static byte[] webp(byte[] d) {
        if (d.length < 12) throw new IllegalStateException("Broken WebP");
        ByteArrayOutputStream out = new ByteArrayOutputStream(d.length);
        out.write(d, 0, 12); // RIFF, velikost (opraví se na konci), WEBP
        int p = 12;
        while (p + 8 <= d.length) {
            String type = new String(d, p, 4, StandardCharsets.ISO_8859_1);
            int length = ByteBuffer.wrap(d, p + 4, 4).order(ByteOrder.LITTLE_ENDIAN).getInt();
            long end = (long) p + 8 + length + (length & 1);
            if (length < 0 || end > d.length) throw new IllegalStateException("Broken WebP chunk");
            if (type.equals("VP8X") && length >= 1) {
                byte[] chunk = java.util.Arrays.copyOfRange(d, p, (int) end);
                chunk[8] &= (byte) ~0x0C; // příznaky „obsahuje EXIF“ (0x08) a „obsahuje XMP“ (0x04)
                out.write(chunk, 0, chunk.length);
            } else if (!type.equals("EXIF") && !type.equals("XMP ")) {
                out.write(d, p, (int) end - p);
            }
            p = (int) end;
        }
        byte[] result = out.toByteArray();
        ByteBuffer.wrap(result, 4, 4).order(ByteOrder.LITTLE_ENDIAN).putInt(result.length - 8);
        return result;
    }

    private static boolean startsWith(byte[] d, int start, int length, String prefix) {
        return length >= prefix.length()
                && new String(d, start, prefix.length(), StandardCharsets.ISO_8859_1).equals(prefix);
    }
}
