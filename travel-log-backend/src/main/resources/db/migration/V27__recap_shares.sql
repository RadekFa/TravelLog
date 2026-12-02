-- Rok v cestování: shrnutí roku se počítá z cest za běhu, ukládá se jen to, že ho autor sdílel do Aktivity (a s jakým popiskem).
CREATE TABLE recap_shares (
    id         BIGINT       NOT NULL AUTO_INCREMENT,
    user_id    BIGINT       NOT NULL,
    year       SMALLINT     NOT NULL,
    note       VARCHAR(280) NULL,
    shared_at  DATETIME(6)  NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_recap_share UNIQUE (user_id, year),
    CONSTRAINT fk_recap_share_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    INDEX ix_recap_share_time (shared_at)
);
