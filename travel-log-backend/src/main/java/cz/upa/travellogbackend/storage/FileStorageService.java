package cz.upa.travellogbackend.storage;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Arrays;
import java.util.Comparator;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;

/*
služba pro ukládání nahraných souborů na disk
soubory leží pod kořenovým adresářem app.storage.root, v DB se ukládá jen relativní cesta
název souboru generuje server (UUID), takže nezáleží na tom, jak soubor pojmenoval uživatel
mazání souborů se odkládá až na úspěšné potvrzení transakce, aby DB a disk zůstaly v souladu
*/
@Service
public class FileStorageService {

    private static final Logger logger = LoggerFactory.getLogger(FileStorageService.class);
    private final Path root;

    public FileStorageService(@Value("${app.storage.root}") String root) throws IOException {
        this.root = Paths.get(root).toAbsolutePath().normalize();
        Files.createDirectories(this.root);
        logger.info("File storage root: {}", this.root);
    }

    // ověří, že soubor je podporovaný obrázek, a uloží ho do zadaného adresáře; vrací relativní cestu
    public StoredFile storeImage(MultipartFile file, String directory) {
        ImageType type = detectImageType(file)
                .orElseThrow(() -> new IllegalArgumentException("Unsupported image format"));
        try (InputStream in = file.getInputStream()) {
            return store(in, type, directory);
        } catch (IOException e) {
            throw new UncheckedIOException("Could not store file", e);
        }
    }

    // médium cesty: obrázek (nejvýš maxImageBytes) nebo video (nejvýš maxVideoBytes); formát podle obsahu souboru
    public StoredMedia storeMedia(MultipartFile file, String directory, long maxImageBytes, long maxVideoBytes) {
        byte[] header = readHeader(file);
        Optional<ImageType> image = ImageType.detect(header);
        Optional<VideoType> video = image.isPresent() ? Optional.empty() : VideoType.detect(header);
        if (image.isEmpty() && video.isEmpty()) {
            throw new IllegalArgumentException("Unsupported file format");
        }
        if (image.isPresent() && file.getSize() > maxImageBytes) {
            throw new IllegalArgumentException("Image is too large");
        }
        if (video.isPresent() && file.getSize() > maxVideoBytes) {
            throw new IllegalArgumentException("Video is too large");
        }
        String extension = image.map(ImageType::getExtension).orElseGet(() -> video.get().getExtension());
        String contentType = image.map(ImageType::getContentType).orElseGet(() -> video.get().getContentType());
        try (InputStream in = file.getInputStream()) {
            String path = write(in, extension, directory);
            // poloha a další metadata se odstraní hned po uložení (u fotek je odstraní už prohlížeč, tohle je pojistka)
            if (image.isPresent()) {
                ImageMetadata.strip(resolve(path), image.get());
            } else if (video.get() != VideoType.WEBM) {
                VideoMetadata.strip(resolve(path));
            }
            return new StoredMedia(path, contentType, Files.size(resolve(path)), video.isPresent());
        } catch (IOException e) {
            throw new UncheckedIOException("Could not store file", e);
        }
    }

    // varianta pro obrázek, který už je v paměti (např. převod dat z databáze)
    public StoredFile storeImage(byte[] content, String directory) {
        ImageType type = ImageType.detect(Arrays.copyOf(content, Math.min(content.length, 12)))
                .orElseThrow(() -> new IllegalArgumentException("Unsupported image format"));
        try (InputStream in = new ByteArrayInputStream(content)) {
            return store(in, type, directory);
        } catch (IOException e) {
            throw new UncheckedIOException("Could not store file", e);
        }
    }

    private StoredFile store(InputStream in, ImageType type, String directory) throws IOException {
        String path = write(in, type.getExtension(), directory);
        ImageMetadata.strip(resolve(path), type);
        return new StoredFile(path, type, Files.size(resolve(path)));
    }

    private String write(InputStream in, String extension, String directory) throws IOException {
        String relativePath = directory + "/" + UUID.randomUUID() + "." + extension;
        Path target = resolve(relativePath);
        Files.createDirectories(target.getParent());
        Files.copy(in, target);
        // pokud se transakce s DB záznamem nepovede, soubor po sobě uklidíme
        runAfterRollback(() -> deleteQuietly(relativePath));
        return relativePath;
    }

    public Resource load(String relativePath) {
        Path path = resolve(relativePath);
        if (!Files.isRegularFile(path)) {
            return null;
        }
        return new FileSystemResource(path);
    }

    // smaže soubor nebo celý adresář až po potvrzení transakce (bez transakce hned)
    public void deleteAfterCommit(String relativePath) {
        TransactionSynchronization sync = new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                deleteQuietly(relativePath);
            }
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(sync);
        } else {
            deleteQuietly(relativePath);
        }
    }

    private void runAfterRollback(Runnable action) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status == STATUS_ROLLED_BACK) {
                    action.run();
                }
            }
        });
    }

    private void deleteQuietly(String relativePath) {
        Path path = resolve(relativePath);
        if (!Files.exists(path)) {
            return;
        }
        try (Stream<Path> walk = Files.walk(path)) {
            // nejdřív soubory, potom adresáře
            walk.sorted(Comparator.reverseOrder()).forEach(p -> {
                try {
                    Files.deleteIfExists(p);
                } catch (IOException e) {
                    logger.warn("Could not delete {}: {}", p, e.getMessage());
                }
            });
        } catch (IOException e) {
            logger.warn("Could not delete {}: {}", path, e.getMessage());
        }
    }

    private Optional<ImageType> detectImageType(MultipartFile file) {
        return ImageType.detect(readHeader(file));
    }

    private byte[] readHeader(MultipartFile file) {
        try (InputStream in = file.getInputStream()) {
            return in.readNBytes(12);
        } catch (IOException e) {
            throw new UncheckedIOException("Could not read uploaded file", e);
        }
    }

    // převede relativní cestu na absolutní a zabrání úniku mimo kořen úložiště (např. "../")
    private Path resolve(String relativePath) {
        Path path = root.resolve(relativePath).normalize();
        if (!path.startsWith(root) || path.equals(root)) {
            throw new IllegalArgumentException("Invalid storage path");
        }
        return path;
    }

    // výsledek uložení: cesta pro DB, rozpoznaný formát a velikost
    public record StoredFile(String path, ImageType type, long size) {}

    // uložené médium cesty (obrázek nebo video)
    public record StoredMedia(String path, String contentType, long size, boolean video) {}
}
