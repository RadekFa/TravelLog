-- Blokování mezi uživateli: blokující (blocker) a blokovaný (blocked) se navzájem nevidí
-- (profil, cesty, aktivita, reakce); přátelství a žádosti mezi nimi se při zablokování ruší.
CREATE TABLE user_blocks (
    id         BIGINT      NOT NULL AUTO_INCREMENT,
    blocker_id BIGINT      NOT NULL,
    blocked_id BIGINT      NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_user_block UNIQUE (blocker_id, blocked_id),
    CONSTRAINT ck_user_block_self CHECK (blocker_id <> blocked_id),
    CONSTRAINT fk_user_block_blocker FOREIGN KEY (blocker_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_user_block_blocked FOREIGN KEY (blocked_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_user_blocks_blocked ON user_blocks (blocked_id);

-- upravený komentář nese čas poslední úpravy (NULL = neupravený)
ALTER TABLE trip_comments ADD COLUMN edited_at DATETIME(6) NULL;
