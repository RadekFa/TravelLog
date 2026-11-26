-- Záznam akcí administrátorů (audit log): kdo, kdy a co ve správě systému udělal.
-- Jméno administrátora a popis cíle se ukládají i jako text, aby záznam zůstal čitelný
-- i po smazání administrátora nebo dotčeného uživatele.

CREATE TABLE admin_actions (
    id             BIGINT       NOT NULL AUTO_INCREMENT,
    admin_id       BIGINT,
    admin_username VARCHAR(255) NOT NULL,
    action         VARCHAR(30)  NOT NULL,
    target_type    VARCHAR(20)  NOT NULL,
    target_id      BIGINT,
    details        VARCHAR(255),
    created_at     DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT fk_admin_action_admin FOREIGN KEY (admin_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX ix_admin_actions_created ON admin_actions (created_at);
