-- Kdy uživatel naposledy otevřel upozornění (zvoneček); novější události se počítají jako nepřečtené.
-- Upozornění samotná se skládají z existujících dat (lajky, komentáře, žádosti o přátelství).
ALTER TABLE users ADD COLUMN notifications_seen_at DATETIME(6) NULL;

-- Komu odpověď míří: vlákno má jednu úroveň (parent_id je vždy komentář nejvyšší úrovně),
-- ale odpověď na odpověď patří autorovi té odpovědi (upozornění a „@jméno“ u odpovědi).
ALTER TABLE trip_comments
    ADD COLUMN reply_to_user_id BIGINT NULL,
    ADD CONSTRAINT fk_comment_reply_to FOREIGN KEY (reply_to_user_id) REFERENCES users (id) ON DELETE SET NULL;
UPDATE trip_comments c JOIN trip_comments p ON p.id = c.parent_id SET c.reply_to_user_id = p.user_id;
