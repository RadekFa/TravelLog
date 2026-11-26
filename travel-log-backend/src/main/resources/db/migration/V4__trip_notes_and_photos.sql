-- Poznámky a fotodokumentace cest.
-- Soubory fotek jsou na disku (app.storage.root), v DB je jen jejich cesta relativní ke kořeni úložiště.

ALTER TABLE user_visited_countries ADD COLUMN note TEXT NULL;

CREATE TABLE trip_photos (
    id           BIGINT       NOT NULL AUTO_INCREMENT,
    visit_id     BIGINT       NOT NULL,
    file_path    VARCHAR(255) NOT NULL,
    content_type VARCHAR(50)  NOT NULL,
    size_bytes   BIGINT       NOT NULL,
    caption      VARCHAR(255),
    created_at   DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_trip_photos_path UNIQUE (file_path),
    CONSTRAINT fk_trip_photo_visit FOREIGN KEY (visit_id) REFERENCES user_visited_countries (id) ON DELETE CASCADE
);
