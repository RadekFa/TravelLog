-- Sociální modul: přátelství mezi uživateli, nastavení soukromí profilu
-- a čas záznamu cesty pro přehled aktivity přátel.

-- PUBLIC = profil vidí každý přihlášený, FRIENDS = jen přátelé, PRIVATE = nikdo kromě vlastníka
ALTER TABLE user_settings
    ADD COLUMN profile_visibility VARCHAR(10) NOT NULL DEFAULT 'FRIENDS',
    ADD CONSTRAINT ck_user_settings_visibility CHECK (profile_visibility IN ('PUBLIC', 'FRIENDS', 'PRIVATE'));

-- čas, kdy uživatel cestu zaznamenal; u dříve uložených cest není znám, použije se večer posledního dne cesty
ALTER TABLE user_visited_countries ADD COLUMN created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6);
UPDATE user_visited_countries SET created_at = TIMESTAMP(departure_date, '20:00:00');

-- žádost o přátelství (PENDING) se přijetím mění na přátelství (ACCEPTED); odmítnutá žádost se smaže
CREATE TABLE friendships (
    id           BIGINT      NOT NULL AUTO_INCREMENT,
    requester_id BIGINT      NOT NULL,
    addressee_id BIGINT      NOT NULL,
    status       VARCHAR(10) NOT NULL,
    created_at   DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    accepted_at  DATETIME(6),
    -- dvojice uživatelů bez ohledu na směr žádosti: brání současné žádosti A→B i B→A
    -- (VIRTUAL, protože MySQL nedovoluje uložené generované sloupce nad sloupci s ON DELETE CASCADE)
    user_low     BIGINT AS (LEAST(requester_id, addressee_id)) VIRTUAL,
    user_high    BIGINT AS (GREATEST(requester_id, addressee_id)) VIRTUAL,
    PRIMARY KEY (id),
    CONSTRAINT uk_friendship_pair UNIQUE (user_low, user_high),
    CONSTRAINT ck_friendship_status CHECK (status IN ('PENDING', 'ACCEPTED')),
    CONSTRAINT fk_friendship_requester FOREIGN KEY (requester_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_friendship_addressee FOREIGN KEY (addressee_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_friendship_addressee_status ON friendships (addressee_id, status);
