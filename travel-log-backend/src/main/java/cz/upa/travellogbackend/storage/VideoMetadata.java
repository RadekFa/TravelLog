package cz.upa.travellogbackend.storage;

import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.Arrays;
import java.util.Set;

/*
odstranění metadat z uloženého videa MP4/MOV (poloha GPS, model telefonu, datum pořízení…)
- soubor se skládá z boxů (velikost, typ, obsah); metadata jsou v boxech udta a meta v kořeni souboru,
  v hlavičce filmu (moov) i v jednotlivých stopách (trak), XMP v boxu uuid v kořeni
- boxy se nemažou, protože by se posunula data videa a rozbily odkazy na ně v tabulkách stop;
  box se jen přejmenuje na „free“ (přehrávače ho přeskočí) a jeho obsah se přepíše nulami,
  takže velikost souboru i všechny odkazy zůstanou stejné
- WebM z prohlížeče ani z telefonů polohu běžně nenese, proto se neupravuje
*/
final class VideoMetadata {

    private static final Set<String> CONTAINERS = Set.of("moov", "trak");
    private static final Set<String> METADATA = Set.of("udta", "meta");
    // identifikátor boxu uuid s metadaty XMP
    private static final byte[] XMP_UUID = {
            (byte) 0xBE, 0x7A, (byte) 0xCF, (byte) 0xCB, (byte) 0x97, (byte) 0xA9, 0x42, (byte) 0xE8,
            (byte) 0x9C, 0x71, (byte) 0x99, (byte) 0x94, (byte) 0x91, (byte) 0xE3, (byte) 0xAF, (byte) 0xAC};
    private static final byte[] FREE = "free".getBytes(StandardCharsets.US_ASCII);
    private static final int CHUNK = 64 * 1024;

    private VideoMetadata() {}

    static void strip(Path file) throws IOException {
        try (FileChannel channel = FileChannel.open(file, StandardOpenOption.READ, StandardOpenOption.WRITE)) {
            walk(channel, 0, channel.size(), true);
        }
    }

    private static void walk(FileChannel channel, long start, long end, boolean root) throws IOException {
        long position = start;
        while (position + 8 <= end) {
            ByteBuffer header = read(channel, position, 8);
            long size = Integer.toUnsignedLong(header.getInt());
            String type = new String(header.array(), 4, 4, StandardCharsets.ISO_8859_1);
            int headerLength = 8;
            if (size == 1) {
                if (position + 16 > end) return;
                size = read(channel, position + 8, 8).getLong();
                headerLength = 16;
            } else if (size == 0) {
                size = end - position; // box až do konce souboru
            }
            // poškozená struktura: zbytek souboru raději nechat beze změny
            if (size < headerLength || position + size > end) return;

            if (CONTAINERS.contains(type)) {
                walk(channel, position + headerLength, position + size, false);
            } else if (METADATA.contains(type) || (root && type.equals("uuid") && isXmp(channel, position + headerLength, position + size))) {
                wipe(channel, position, headerLength, size);
            }
            position += size;
        }
    }

    private static boolean isXmp(FileChannel channel, long contentStart, long end) throws IOException {
        return contentStart + XMP_UUID.length <= end
                && Arrays.equals(read(channel, contentStart, XMP_UUID.length).array(), XMP_UUID);
    }

    // box přejmenuje na „free“ a obsah přepíše nulami (velikost zůstane)
    private static void wipe(FileChannel channel, long position, int headerLength, long size) throws IOException {
        channel.write(ByteBuffer.wrap(FREE), position + 4);
        byte[] zeros = new byte[(int) Math.min(CHUNK, size)];
        for (long offset = position + headerLength; offset < position + size; ) {
            int length = (int) Math.min(zeros.length, position + size - offset);
            offset += channel.write(ByteBuffer.wrap(zeros, 0, length), offset);
        }
    }

    private static ByteBuffer read(FileChannel channel, long position, int length) throws IOException {
        ByteBuffer buffer = ByteBuffer.allocate(length);
        while (buffer.hasRemaining()) {
            if (channel.read(buffer, position + buffer.position()) < 0) throw new IOException("Unexpected end of file");
        }
        return buffer.flip();
    }
}
