-- Plánování budoucích tras: trasa je uspořádaný seznam zastávek (států).
-- Trasu vidí jen její autor. Po dokončení se zastávky s daty převedou na skutečné cesty
-- a trasa zůstane uložená jako dokončená (completed_at).

CREATE TABLE planned_routes (
    id            BIGINT       NOT NULL AUTO_INCREMENT,
    user_id       BIGINT       NOT NULL,
    name          VARCHAR(100) NOT NULL,
    planned_start DATE,
    planned_end   DATE,
    note          TEXT,
    created_at    DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    completed_at  DATETIME(6),
    PRIMARY KEY (id),
    CONSTRAINT fk_route_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ck_route_dates CHECK (planned_end IS NULL OR planned_start IS NULL OR planned_end >= planned_start)
);

-- position určuje pořadí zastávek; stát se může na trase opakovat (např. návrat přes stejnou zemi)
CREATE TABLE route_stops (
    id             BIGINT  NOT NULL AUTO_INCREMENT,
    route_id       BIGINT  NOT NULL,
    position       INT     NOT NULL,
    country_code   CHAR(2) NOT NULL,
    arrival_date   DATE,
    departure_date DATE,
    PRIMARY KEY (id),
    CONSTRAINT fk_stop_route FOREIGN KEY (route_id) REFERENCES planned_routes (id) ON DELETE CASCADE,
    CONSTRAINT fk_stop_country FOREIGN KEY (country_code) REFERENCES countries (iso_code) ON DELETE RESTRICT,
    CONSTRAINT ck_stop_dates CHECK (departure_date IS NULL OR arrival_date IS NULL OR departure_date >= arrival_date)
);

CREATE INDEX ix_route_stops_route ON route_stops (route_id, position);
