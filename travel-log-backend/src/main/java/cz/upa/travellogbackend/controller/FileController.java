package cz.upa.travellogbackend.controller;

import cz.upa.travellogbackend.storage.FileStorageService;
import cz.upa.travellogbackend.storage.FileUrlSigner;
import cz.upa.travellogbackend.storage.ImageType;
import cz.upa.travellogbackend.storage.VideoType;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;

// controller pro stahování souborů z úložiště (fotky cest, profilové fotky)
// přístup neřídí JWT token, ale podpis v odkazu, který vydává API jen oprávněným uživatelům
@RestController
public class FileController {

    private static final Logger logger = LoggerFactory.getLogger(FileController.class);
    private final FileStorageService storage;
    private final FileUrlSigner signer;

    public FileController(FileStorageService storage, FileUrlSigner signer) {
        this.storage = storage;
        this.signer = signer;
    }

    @GetMapping(FileUrlSigner.URL_PREFIX + "**")
    public ResponseEntity<Resource> getFile(HttpServletRequest request,
                                            @RequestParam long expires,
                                            @RequestParam String sig) {
        String relativePath = URLDecoder.decode(
                request.getRequestURI().substring(request.getContextPath().length() + FileUrlSigner.URL_PREFIX.length()),
                StandardCharsets.UTF_8);

        if (!signer.isValid(relativePath, expires, sig)) {
            logger.warn("Rejected file request with invalid or expired signature: {}", relativePath);
            return ResponseEntity.status(403).build();
        }

        Resource file = storage.load(relativePath);
        if (file == null) {
            return ResponseEntity.notFound().build();
        }

        // u videa Spring sám vyřídí požadavky na část souboru (hlavička Range), takže jde video přetáčet
        MediaType type = ImageType.fromExtension(relativePath).map(ImageType::getContentType)
                .or(() -> VideoType.fromExtension(relativePath).map(VideoType::getContentType))
                .map(MediaType::parseMediaType)
                .orElse(MediaType.APPLICATION_OCTET_STREAM);

        return ResponseEntity.ok()
                .contentType(type)
                // soukromá data: cachovat smí jen prohlížeč uživatele, ne sdílené proxy
                .cacheControl(CacheControl.maxAge(1, TimeUnit.HOURS).cachePrivate())
                .body(file);
    }
}
