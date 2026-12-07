-- Odpověď na konkrétní zprávu, smazání vlastní zprávy a reakce na zprávy.
-- reply_to_id: zpráva, na kterou zpráva odpovídá (po jejím úplném odstranění zůstane odpověď bez citace)
-- deleted_at: kdy odesílatel zprávu smazal; obsah (text, obrázky, cesta) se odstraní, v konverzaci zůstane „smazáno“
ALTER TABLE messages
    ADD COLUMN reply_to_id BIGINT      NULL,
    ADD COLUMN deleted_at  DATETIME(6) NULL,
    ADD CONSTRAINT fk_message_reply_to FOREIGN KEY (reply_to_id) REFERENCES messages (id) ON DELETE SET NULL;

-- reakce: každý účastník má u zprávy nejvýš jednu; ukládá se kód (HEART, LAUGH…), emoji dodá aplikace
CREATE TABLE message_reactions (
    id          BIGINT      NOT NULL AUTO_INCREMENT,
    message_id  BIGINT      NOT NULL,
    user_id     BIGINT      NOT NULL,
    reaction    VARCHAR(10) NOT NULL,
    created_at  DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uq_message_reaction UNIQUE (message_id, user_id),
    CONSTRAINT fk_message_reaction_message FOREIGN KEY (message_id) REFERENCES messages (id) ON DELETE CASCADE,
    CONSTRAINT fk_message_reaction_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
