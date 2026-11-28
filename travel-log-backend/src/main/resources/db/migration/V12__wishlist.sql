-- Seznam přání: státy, které chce uživatel navštívit.
-- Sen je splněný, když uživatel zaznamená cestu do státu s příjezdem v den přidání nebo později
-- (počítá se z cest, nic dalšího se neukládá). Názvy úspěchů překládá frontend podle kódu.

CREATE TABLE wishlist_items (
    id            BIGINT      NOT NULL AUTO_INCREMENT,
    user_id       BIGINT      NOT NULL,
    country_code  CHAR(2)     NOT NULL,
    created_at    DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uq_wishlist_user_country UNIQUE (user_id, country_code),
    CONSTRAINT fk_wishlist_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_wishlist_country FOREIGN KEY (country_code) REFERENCES countries (iso_code)
);

INSERT INTO achievements (code, type, requirement_value, target_continents) VALUES
  ('dreamer', 'WISHLIST_SIZE', 5, NULL),
  ('dream_come_true', 'DREAMS_FULFILLED', 1, NULL),
  ('wish_master', 'DREAMS_FULFILLED', 5, NULL);
