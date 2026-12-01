-- Odměny: cestovatelské míle (vlastní měna, XP pro úroveň zůstávají beze změny) a nákupy v obchodě.
-- Míle jsou kniha pohybů: kladné připsání (denní odměna, kolo štěstí, denní úkoly), záporná útrata (nákup).
-- Dvojice (reason, ref) je u uživatele unikátní, takže tutéž denní odměnu nejde vyzvednout dvakrát.
CREATE TABLE mile_transactions (
    id         BIGINT      NOT NULL AUTO_INCREMENT,
    user_id    BIGINT      NOT NULL,
    amount     INT         NOT NULL,
    reason     VARCHAR(20) NOT NULL,
    ref        VARCHAR(40) NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_mile_transaction UNIQUE (user_id, reason, ref),
    CONSTRAINT ck_mile_reason CHECK (reason IN ('CHECKIN', 'WHEEL', 'QUEST', 'QUEST_BONUS', 'PURCHASE')),
    CONSTRAINT fk_mile_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

-- zakoupené odměny; text odměny je ve frontendu podle kódu, kupon je ukázkový (bez skutečného partnera)
CREATE TABLE reward_purchases (
    id           BIGINT      NOT NULL AUTO_INCREMENT,
    user_id      BIGINT      NOT NULL,
    reward_code  VARCHAR(30) NOT NULL,
    cost         INT         NOT NULL,
    voucher_code VARCHAR(20) NULL,
    valid_until  DATE        NULL,
    created_at   DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT ck_reward_cost CHECK (cost > 0),
    CONSTRAINT fk_reward_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_reward_purchases_user ON reward_purchases (user_id, created_at);
