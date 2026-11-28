-- Deník cesty: zápisky po dnech s náladou, místem (městem) a připojenými fotkami.
-- Texty nálad a názvy úspěchů překládá frontend podle kódu.

CREATE TABLE trip_entries (
    id          BIGINT        NOT NULL AUTO_INCREMENT,
    visit_id    BIGINT        NOT NULL,
    entry_date  DATE          NOT NULL,
    title       VARCHAR(120)  NULL,
    text        TEXT          NULL,
    mood        VARCHAR(20)   NULL,
    -- místo zápisku (obvykle město); souřadnice dodá vyhledávání míst na frontendu a slouží pro mapu
    place_name  VARCHAR(120)  NULL,
    latitude    DECIMAL(9, 6) NULL,
    longitude   DECIMAL(9, 6) NULL,
    created_at  DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT fk_entry_visit FOREIGN KEY (visit_id) REFERENCES user_visited_countries (id) ON DELETE CASCADE,
    CONSTRAINT ck_entry_mood CHECK (mood IS NULL OR mood IN ('AMAZING', 'HAPPY', 'NEUTRAL', 'TIRED', 'BAD')),
    CONSTRAINT ck_entry_coordinates CHECK ((latitude IS NULL) = (longitude IS NULL))
);

CREATE INDEX ix_trip_entries_visit ON trip_entries (visit_id, entry_date);

-- Fotka cesty může patřit ke konkrétnímu zápisku; smazáním zápisku zůstane v galerii cesty.
ALTER TABLE trip_photos
    ADD COLUMN entry_id BIGINT NULL,
    ADD CONSTRAINT fk_photo_entry FOREIGN KEY (entry_id) REFERENCES trip_entries (id) ON DELETE SET NULL;

-- Úspěchy za deník: počet zápisků, cesty popsané den po dni a navštívená města.
INSERT INTO achievements (code, type, requirement_value, target_continents) VALUES
  ('first_page', 'DIARY_ENTRIES', 1, NULL),
  ('storyteller', 'DIARY_ENTRIES', 10, NULL),
  ('chronicler', 'DIARY_ENTRIES', 50, NULL),
  ('day_by_day', 'DIARY_COMPLETE_TRIPS', 1, NULL),
  ('memory_keeper', 'DIARY_COMPLETE_TRIPS', 5, NULL),
  ('city_hopper', 'CITIES_VISITED', 5, NULL),
  ('urban_explorer', 'CITIES_VISITED', 20, NULL);
