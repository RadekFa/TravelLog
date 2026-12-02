-- Nahlášení nevhodného obsahu (cesta s popiskem a fotkami, komentář) a jeho vyřízení administrátorem.
-- trip_id je cesta, ke které obsah patří (u komentáře jeho cesta) – se smazanou cestou zaniknou i nahlášení.
-- owner_id je autor nahlášeného obsahu (komu přijde upozornění, když moderátor obsah odebere).
CREATE TABLE content_reports (
    id           BIGINT       NOT NULL AUTO_INCREMENT,
    reporter_id  BIGINT       NOT NULL,
    target_type  VARCHAR(10)  NOT NULL,
    target_id    BIGINT       NOT NULL,
    trip_id      BIGINT       NOT NULL,
    owner_id     BIGINT       NOT NULL,
    reason       VARCHAR(20)  NOT NULL,
    detail       VARCHAR(500) NULL,
    created_at   DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    resolved_at  DATETIME(6)  NULL,
    resolution   VARCHAR(10)  NULL,
    resolved_by  BIGINT       NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_report UNIQUE (reporter_id, target_type, target_id),
    CONSTRAINT ck_report_target CHECK (target_type IN ('TRIP', 'COMMENT')),
    CONSTRAINT ck_report_reason CHECK (reason IN ('SPAM', 'OFFENSIVE', 'INAPPROPRIATE', 'PRIVACY', 'OTHER')),
    CONSTRAINT ck_report_resolution CHECK (resolution IS NULL OR resolution IN ('KEPT', 'REMOVED', 'BLOCKED')),
    CONSTRAINT fk_report_reporter FOREIGN KEY (reporter_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_report_trip FOREIGN KEY (trip_id) REFERENCES user_visited_countries (id) ON DELETE CASCADE,
    CONSTRAINT fk_report_owner FOREIGN KEY (owner_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_report_resolver FOREIGN KEY (resolved_by) REFERENCES users (id) ON DELETE SET NULL,
    INDEX ix_report_open (resolved_at, created_at),
    INDEX ix_report_target (target_type, target_id)
);
