-- Zeměpisný kvíz a týdenní/měsíční výzvy.
-- Otázky kvízu skládá frontend z číselníku států; ukládá se jen výsledek kola.
-- Výzvy jsou definované v kódu (ChallengeService), ukládá se jen splnění v daném období kvůli bodům a sérii.

CREATE TABLE quiz_results (
    id          BIGINT      NOT NULL AUTO_INCREMENT,
    user_id     BIGINT      NOT NULL,
    mode        VARCHAR(20) NOT NULL,
    score       INT         NOT NULL,
    total       INT         NOT NULL,
    created_at  DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT fk_quiz_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ck_quiz_mode CHECK (mode IN ('FLAGS', 'CAPITALS', 'MIXED')),
    CONSTRAINT ck_quiz_score CHECK (score >= 0 AND score <= total AND total BETWEEN 5 AND 20)
);

CREATE INDEX ix_quiz_results_user ON quiz_results (user_id, created_at);

CREATE TABLE user_challenges (
    id            BIGINT      NOT NULL AUTO_INCREMENT,
    user_id       BIGINT      NOT NULL,
    code          VARCHAR(40) NOT NULL,
    period_start  DATE        NOT NULL,
    completed_at  DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uq_user_challenge UNIQUE (user_id, code, period_start),
    CONSTRAINT fk_challenge_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

INSERT INTO achievements (code, type, requirement_value, target_continents) VALUES
  ('quiz_rookie', 'QUIZ_ROUNDS', 1, NULL),
  ('quiz_regular', 'QUIZ_ROUNDS', 25, NULL),
  ('flawless', 'QUIZ_PERFECT', 1, NULL),
  ('geographer', 'QUIZ_CORRECT', 200, NULL),
  ('challenger', 'CHALLENGES_COMPLETED', 5, NULL),
  ('challenge_champion', 'CHALLENGES_COMPLETED', 25, NULL);
