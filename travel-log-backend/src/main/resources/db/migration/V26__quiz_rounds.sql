-- Kvíz řízený serverem: otázky kola vybírá a odpovědi vyhodnocuje server, klient už neposílá skóre.
-- Rozehrané kolo: otázky (kód typu, stát a čtyři možnosti), počet zodpovězených a správných odpovědí
-- a začátek aktuální otázky kvůli časovému limitu. Dohrané kolo se smaže, zůstane jen výsledek v quiz_results.
CREATE TABLE quiz_rounds (
    id                  BIGINT       NOT NULL AUTO_INCREMENT,
    user_id             BIGINT       NOT NULL,
    mode                VARCHAR(10)  NOT NULL,
    questions           VARCHAR(600) NOT NULL,
    answered            INT          NOT NULL DEFAULT 0,
    correct             INT          NOT NULL DEFAULT 0,
    question_started_at DATETIME(6)  NOT NULL,
    created_at          DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT ck_quiz_round_mode CHECK (mode IN ('FLAGS', 'CAPITALS', 'MIXED')),
    CONSTRAINT fk_quiz_round_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
