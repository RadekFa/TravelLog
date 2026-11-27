-- Domovská země uživatele (zobrazí se na mapě, u států se ukazuje vzdálenost od domova)
-- a způsob dopravy u cesty. Názvy států i dopravy překládá frontend podle kódu.

ALTER TABLE user_settings
    ADD COLUMN home_country_code CHAR(2) NULL,
    ADD CONSTRAINT fk_settings_home_country FOREIGN KEY (home_country_code) REFERENCES countries (iso_code);

ALTER TABLE user_visited_countries
    ADD COLUMN transport_mode VARCHAR(20) NULL,
    ADD CONSTRAINT ck_visit_transport CHECK (transport_mode IS NULL OR transport_mode IN ('PLANE', 'CAR', 'TRAIN', 'BUS', 'SHIP', 'BIKE'));
