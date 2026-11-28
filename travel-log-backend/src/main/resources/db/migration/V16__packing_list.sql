-- Balicí seznam k cestě. Položka je buď z šablony (item_code, text překládá frontend),
-- nebo vlastní (label od uživatele) – vždy právě jedno z toho.

CREATE TABLE trip_packing_items (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    visit_id    BIGINT       NOT NULL,
    category    VARCHAR(20)  NOT NULL,
    item_code   VARCHAR(40)  NULL,
    label       VARCHAR(80)  NULL,
    packed      BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT fk_packing_visit FOREIGN KEY (visit_id) REFERENCES user_visited_countries (id) ON DELETE CASCADE,
    CONSTRAINT ck_packing_category CHECK (category IN ('DOCUMENTS', 'CLOTHES', 'TOILETRIES', 'ELECTRONICS', 'HEALTH', 'OTHER')),
    CONSTRAINT ck_packing_text CHECK ((item_code IS NULL) <> (label IS NULL))
);

CREATE INDEX ix_packing_visit ON trip_packing_items (visit_id, created_at);

-- úspěch: celý balicí seznam (alespoň 5 položek) sbalený
INSERT INTO achievements (code, type, requirement_value, target_continents) VALUES
  ('ready_to_go', 'PACKED_TRIPS', 1, NULL);
