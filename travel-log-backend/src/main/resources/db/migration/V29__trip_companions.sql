-- Spolucestující: autor cesty označí přátele, se kterými jel. Cesta zůstává autorovi (jedna cesta = jeden stát),
-- označený ji vidí na svém profilu v sekci „Cesty s přáteli“ a může se z ní sám odebrat.
CREATE TABLE trip_companions (
    id         BIGINT      NOT NULL AUTO_INCREMENT,
    visit_id   BIGINT      NOT NULL,
    user_id    BIGINT      NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uq_trip_companion UNIQUE (visit_id, user_id),
    CONSTRAINT fk_companion_visit FOREIGN KEY (visit_id) REFERENCES user_visited_countries (id) ON DELETE CASCADE,
    CONSTRAINT fk_companion_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    INDEX ix_companion_user (user_id, created_at)
);
