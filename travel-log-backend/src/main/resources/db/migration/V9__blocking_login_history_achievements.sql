-- Blokace účtů, historie přihlášení a nové kategorie achievementů.

-- Okamžik zablokování účtu administrátorem; NULL = účet je aktivní.
-- Zablokovaný uživatel se nepřihlásí, jeho platný token přestane fungovat a ostatním se nezobrazuje.
ALTER TABLE users ADD COLUMN blocked_at DATETIME(6) NULL;

-- Historie přihlášení pro administraci (bezpečnostní přehled a statistika aktivity).
-- Zaznamenávají se pokusy o přihlášení k existujícím účtům; záznamy starší než 180 dní se mažou.
CREATE TABLE login_events (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    user_id     BIGINT       NOT NULL,
    outcome     VARCHAR(20)  NOT NULL,
    ip_address  VARCHAR(45),
    user_agent  VARCHAR(255),
    created_at  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT fk_login_event_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_login_events_created ON login_events (created_at);
CREATE INDEX ix_login_events_user ON login_events (user_id, created_at);

-- Nové achievementy: počet cest, fotky, délka cesty, opakované návštěvy, plánované trasy a přátelé.
INSERT INTO achievements (code, type, requirement_value, target_continents) VALUES
  ('frequent_flyer', 'TRIPS_TOTAL', 10, NULL),
  ('road_warrior', 'TRIPS_TOTAL', 25, NULL),
  ('shutterbug', 'PHOTOS_UPLOADED', 10, NULL),
  ('photo_archivist', 'PHOTOS_UPLOADED', 50, NULL),
  ('long_stay', 'LONGEST_TRIP_DAYS', 14, NULL),
  ('nomad', 'LONGEST_TRIP_DAYS', 30, NULL),
  ('regular_guest', 'REPEAT_VISITS', 3, NULL),
  ('planner', 'ROUTES_COMPLETED', 1, NULL),
  ('master_planner', 'ROUTES_COMPLETED', 5, NULL),
  ('social_traveler', 'FRIENDS', 1, NULL),
  ('travel_crew', 'FRIENDS', 5, NULL);
