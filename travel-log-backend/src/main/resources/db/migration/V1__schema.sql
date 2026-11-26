-- Výchozí schéma databáze TravelLog.
-- Jazykově závislé texty (názvy států, hlavní města, jazyky, texty achievementů) se v DB neukládají,
-- frontend je překládá podle kódů (ISO kód státu, kód kontinentu, kód měny, kód achievementu).

CREATE TABLE users (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    email       VARCHAR(255) NOT NULL,
    password    VARCHAR(255) NOT NULL,
    full_name   VARCHAR(255),
    username    VARCHAR(255) NOT NULL,
    birth_date  DATE,
    role        VARCHAR(20)  NOT NULL DEFAULT 'ROLE_USER',
    created_at  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_users_email UNIQUE (email),
    CONSTRAINT uk_users_username UNIQUE (username)
);

CREATE TABLE user_settings (
    id                    BIGINT      NOT NULL AUTO_INCREMENT,
    user_id               BIGINT      NOT NULL,
    notifications_enabled BOOLEAN     NOT NULL DEFAULT TRUE,
    dark_mode_enabled     BOOLEAN     NOT NULL DEFAULT FALSE,
    travel_goal           INT         NOT NULL DEFAULT 20,
    language              VARCHAR(5)  NOT NULL DEFAULT 'en',
    profile_picture       LONGTEXT,
    PRIMARY KEY (id),
    CONSTRAINT uk_user_settings_user UNIQUE (user_id),
    CONSTRAINT fk_user_settings_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

-- Číselník států, primárním klíčem je ISO 3166-1 alpha-2 kód (malými písmeny, např. 'cz').
-- Obrázky a vlajky se odvozují z kódu: /countries/{iso}.{avif|webp|jpg}, /flags/{iso}.svg
CREATE TABLE countries (
    iso_code      CHAR(2) NOT NULL,
    continent     CHAR(2) NOT NULL,
    population    BIGINT  NOT NULL,
    area_km2      DOUBLE  NOT NULL,
    currency_code CHAR(3) NOT NULL,
    PRIMARY KEY (iso_code),
    CONSTRAINT ck_countries_continent CHECK (continent IN ('EU', 'AS', 'AF', 'NA', 'SA', 'OC'))
);

CREATE TABLE user_visited_countries (
    id             BIGINT  NOT NULL AUTO_INCREMENT,
    user_id        BIGINT  NOT NULL,
    country_code   CHAR(2) NOT NULL,
    arrival_date   DATE    NOT NULL,
    departure_date DATE    NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_visit_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    -- stát z číselníku nelze smazat, dokud na něj odkazují cesty uživatelů
    CONSTRAINT fk_visit_country FOREIGN KEY (country_code) REFERENCES countries (iso_code) ON DELETE RESTRICT,
    CONSTRAINT ck_visit_dates CHECK (departure_date >= arrival_date)
);

CREATE TABLE achievements (
    code              VARCHAR(50) NOT NULL,
    type              VARCHAR(30) NOT NULL,
    requirement_value INT         NOT NULL,
    target_continents VARCHAR(50),
    PRIMARY KEY (code)
);

-- Získané achievementy; záznam vzniká v okamžiku splnění podmínky a zaniká, pokud ji uživatel přestane splňovat.
CREATE TABLE user_achievements (
    id               BIGINT      NOT NULL AUTO_INCREMENT,
    user_id          BIGINT      NOT NULL,
    achievement_code VARCHAR(50) NOT NULL,
    earned_at        DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_user_achievement UNIQUE (user_id, achievement_code),
    CONSTRAINT fk_user_achievement_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_user_achievement_def FOREIGN KEY (achievement_code) REFERENCES achievements (code) ON DELETE CASCADE
);
