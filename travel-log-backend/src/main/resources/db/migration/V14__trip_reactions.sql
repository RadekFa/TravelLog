-- Reakce na cesty: lajky a komentáře od uživatelů, kterým soukromí dovoluje cestu vidět.
-- Smazáním cesty nebo účtu zmizí i reakce. Názvy úspěchů překládá frontend podle kódu.

CREATE TABLE trip_likes (
    id          BIGINT      NOT NULL AUTO_INCREMENT,
    visit_id    BIGINT      NOT NULL,
    user_id     BIGINT      NOT NULL,
    created_at  DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uq_like_visit_user UNIQUE (visit_id, user_id),
    CONSTRAINT fk_like_visit FOREIGN KEY (visit_id) REFERENCES user_visited_countries (id) ON DELETE CASCADE,
    CONSTRAINT fk_like_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE trip_comments (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    visit_id    BIGINT       NOT NULL,
    user_id     BIGINT       NOT NULL,
    text        VARCHAR(500) NOT NULL,
    created_at  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT fk_comment_visit FOREIGN KEY (visit_id) REFERENCES user_visited_countries (id) ON DELETE CASCADE,
    CONSTRAINT fk_comment_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_trip_comments_visit ON trip_comments (visit_id, created_at);

INSERT INTO achievements (code, type, requirement_value, target_continents) VALUES
  ('crowd_favorite', 'LIKES_RECEIVED', 10, NULL),
  ('good_friend', 'COMMENTS_WRITTEN', 10, NULL);
