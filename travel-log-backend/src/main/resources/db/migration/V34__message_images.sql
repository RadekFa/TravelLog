-- Více obrázků v jedné zprávě (album): obrázky zprávy ve vlastní tabulce v pořadí, v jakém je odesílatel vybral.
-- Dosavadní obrázek ze sloupce messages.image_path se přesune jako první obrázek zprávy.
CREATE TABLE message_images (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    message_id  BIGINT       NOT NULL,
    image_path  VARCHAR(255) NOT NULL,
    position    INT          NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_message_image_position UNIQUE (message_id, position),
    CONSTRAINT fk_message_image_message FOREIGN KEY (message_id) REFERENCES messages (id) ON DELETE CASCADE
);

INSERT INTO message_images (message_id, image_path, position)
SELECT id, image_path, 0 FROM messages WHERE image_path IS NOT NULL;

ALTER TABLE messages DROP COLUMN image_path;
