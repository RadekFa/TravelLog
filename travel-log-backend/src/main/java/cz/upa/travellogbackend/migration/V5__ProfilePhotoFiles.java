package cz.upa.travellogbackend.migration;

import cz.upa.travellogbackend.storage.FileStorageService;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.Base64;

/*
Flyway migrace v Javě: přesun profilových fotek z databáze do úložiště souborů
dosud byla fotka uložená jako base64 (data URL) ve sloupci user_settings.profile_picture
migrace každou fotku dekóduje, uloží jako soubor do users/{id}/avatar a v DB nechá jen cestu
Java je potřeba proto, že SQL migrace neumí zapisovat soubory; Spring Boot ji předá Flyway jako bean
*/
@Component
public class V5__ProfilePhotoFiles extends BaseJavaMigration {

    private static final Logger logger = LoggerFactory.getLogger(V5__ProfilePhotoFiles.class);
    private final FileStorageService storage;

    public V5__ProfilePhotoFiles(FileStorageService storage) {
        this.storage = storage;
    }

    @Override
    public void migrate(Context context) throws Exception {
        Connection connection = context.getConnection();

        try (Statement statement = connection.createStatement()) {
            statement.execute("ALTER TABLE user_settings ADD COLUMN profile_photo_path VARCHAR(255) NULL");
        }

        int converted = 0;
        try (Statement select = connection.createStatement();
             ResultSet rows = select.executeQuery(
                     "SELECT id, user_id, profile_picture FROM user_settings WHERE profile_picture IS NOT NULL");
             PreparedStatement update = connection.prepareStatement(
                     "UPDATE user_settings SET profile_photo_path = ? WHERE id = ?")) {
            while (rows.next()) {
                byte[] image = decodeDataUrl(rows.getString("profile_picture"));
                if (image == null) {
                    logger.warn("Skipping unreadable profile picture of settings ID {}", rows.getLong("id"));
                    continue;
                }
                try {
                    String path = storage.storeImage(image, "users/" + rows.getLong("user_id") + "/avatar").path();
                    update.setString(1, path);
                    update.setLong(2, rows.getLong("id"));
                    update.executeUpdate();
                    converted++;
                } catch (IllegalArgumentException e) {
                    logger.warn("Skipping profile picture of settings ID {}: {}", rows.getLong("id"), e.getMessage());
                }
            }
        }

        try (Statement statement = connection.createStatement()) {
            statement.execute("ALTER TABLE user_settings DROP COLUMN profile_picture");
        }
        logger.info("Moved {} profile picture(s) from the database to file storage", converted);
    }

    // "data:image/jpeg;base64,/9j/..." -> bajty obrázku; null pro neplatná data
    static byte[] decodeDataUrl(String dataUrl) {
        int comma = dataUrl.indexOf(',');
        if (!dataUrl.startsWith("data:") || comma < 0) {
            return null;
        }
        try {
            return Base64.getDecoder().decode(dataUrl.substring(comma + 1));
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
}
