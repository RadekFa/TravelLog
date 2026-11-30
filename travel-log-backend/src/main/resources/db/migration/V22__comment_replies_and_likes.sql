-- Odpovědi na komentáře (vlákno do jedné úrovně: odpověď na odpověď patří pod stejný komentář)
-- a lajky komentářů. Smazáním komentáře zmizí i jeho odpovědi a lajky.
ALTER TABLE trip_comments
    ADD COLUMN parent_id BIGINT NULL,
    ADD CONSTRAINT fk_comment_parent FOREIGN KEY (parent_id) REFERENCES trip_comments (id) ON DELETE CASCADE;

CREATE TABLE comment_likes (
    id         BIGINT      NOT NULL AUTO_INCREMENT,
    comment_id BIGINT      NOT NULL,
    user_id    BIGINT      NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_comment_like UNIQUE (comment_id, user_id),
    CONSTRAINT fk_comment_like_comment FOREIGN KEY (comment_id) REFERENCES trip_comments (id) ON DELETE CASCADE,
    CONSTRAINT fk_comment_like_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
