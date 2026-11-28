-- Rozpočet cesty: plánovaná částka a výdaje podle kategorií.
-- Výdaje se ukládají v měně, ve které uživatel platil; přepočet na jednu měnu dělá frontend
-- podle aktuálních kurzů (kurzy se neukládají). Názvy kategorií a úspěchů překládá frontend.

ALTER TABLE user_visited_countries
    ADD COLUMN budget_amount DECIMAL(12, 2) NULL,
    ADD COLUMN budget_currency CHAR(3) NULL,
    ADD CONSTRAINT ck_visit_budget CHECK ((budget_amount IS NULL) = (budget_currency IS NULL) AND (budget_amount IS NULL OR budget_amount > 0));

CREATE TABLE trip_expenses (
    id          BIGINT         NOT NULL AUTO_INCREMENT,
    visit_id    BIGINT         NOT NULL,
    category    VARCHAR(20)    NOT NULL,
    amount      DECIMAL(12, 2) NOT NULL,
    currency    CHAR(3)        NOT NULL,
    note        VARCHAR(120)   NULL,
    created_at  DATETIME(6)    NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT fk_expense_visit FOREIGN KEY (visit_id) REFERENCES user_visited_countries (id) ON DELETE CASCADE,
    CONSTRAINT ck_expense_category CHECK (category IN ('TRANSPORT', 'ACCOMMODATION', 'FOOD', 'ACTIVITIES', 'SHOPPING', 'OTHER')),
    CONSTRAINT ck_expense_amount CHECK (amount > 0)
);

CREATE INDEX ix_trip_expenses_visit ON trip_expenses (visit_id, created_at);

INSERT INTO achievements (code, type, requirement_value, target_continents) VALUES
  ('bookkeeper', 'EXPENSES_RECORDED', 20, NULL),
  ('budget_tracker', 'EXPENSE_TRIPS', 5, NULL);
