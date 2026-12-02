-- Označení (@jméno) v komentářích: koho komentář zmiňuje. Ukládají se jen existující uživatelé, kteří cestu smí vidět;
-- slouží pro odkaz na profil v textu komentáře a pro upozornění označenému. Se smazaným komentářem zmizí i označení.
CREATE TABLE comment_mentions (
    id         BIGINT      NOT NULL AUTO_INCREMENT,
    comment_id BIGINT      NOT NULL,
    user_id    BIGINT      NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uq_comment_mention UNIQUE (comment_id, user_id),
    CONSTRAINT fk_mention_comment FOREIGN KEY (comment_id) REFERENCES trip_comments (id) ON DELETE CASCADE,
    CONSTRAINT fk_mention_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    INDEX ix_mention_user (user_id, created_at)
);
