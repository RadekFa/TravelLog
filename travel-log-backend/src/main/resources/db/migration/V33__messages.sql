-- Soukromé zprávy: konverzace dvou lidí (DIRECT) nebo skupina přátel (GROUP).
-- direct_key = "menší_id:větší_id" – mezi dvěma lidmi existuje nejvýš jedna osobní konverzace.
-- last_message_at slouží k řazení seznamu konverzací (nejnovější nahoře).
CREATE TABLE conversations (
    id               BIGINT      NOT NULL AUTO_INCREMENT,
    type             VARCHAR(10) NOT NULL,
    name             VARCHAR(60) NULL,
    direct_key       VARCHAR(41) NULL,
    created_by       BIGINT      NULL,
    created_at       DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    last_message_at  DATETIME(6) NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_conversation_direct UNIQUE (direct_key),
    CONSTRAINT ck_conversation_type CHECK (type IN ('DIRECT', 'GROUP')),
    CONSTRAINT fk_conversation_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
);

-- Účastníci konverzace. REQUEST = žádost o zprávu od někoho, kdo není přítel – čeká na přijetí.
-- last_read_id = poslední přečtená zpráva (počet nepřečtených a „Přečteno“ u odeslané zprávy).
CREATE TABLE conversation_members (
    id               BIGINT      NOT NULL AUTO_INCREMENT,
    conversation_id  BIGINT      NOT NULL,
    user_id          BIGINT      NOT NULL,
    status           VARCHAR(10) NOT NULL,
    joined_at        DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    last_read_id     BIGINT      NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_conversation_member UNIQUE (conversation_id, user_id),
    CONSTRAINT ck_conversation_member_status CHECK (status IN ('ACTIVE', 'REQUEST')),
    CONSTRAINT fk_member_conversation FOREIGN KEY (conversation_id) REFERENCES conversations (id) ON DELETE CASCADE,
    CONSTRAINT fk_member_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    INDEX ix_member_user (user_id, status)
);

-- Zpráva: text, obrázek (cesta v úložišti) nebo sdílená cesta – aspoň jedno z toho (hlídá aplikace;
-- MySQL nedovolí kontrolní podmínku nad sloupcem s cizím klíčem ON DELETE SET NULL).
-- Se smazanou cestou zůstane zpráva, jen bez náhledu cesty.
CREATE TABLE messages (
    id               BIGINT        NOT NULL AUTO_INCREMENT,
    conversation_id  BIGINT        NOT NULL,
    sender_id        BIGINT        NOT NULL,
    body             VARCHAR(2000) NULL,
    image_path       VARCHAR(255)  NULL,
    trip_id          BIGINT        NULL,
    created_at       DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT fk_message_conversation FOREIGN KEY (conversation_id) REFERENCES conversations (id) ON DELETE CASCADE,
    CONSTRAINT fk_message_sender FOREIGN KEY (sender_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_message_trip FOREIGN KEY (trip_id) REFERENCES user_visited_countries (id) ON DELETE SET NULL,
    INDEX ix_message_conversation (conversation_id, id)
);
