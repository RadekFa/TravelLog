-- Sledování jako na Instagramu místo nesměrových přátelství: každý směr je samostatný záznam.
-- APPROVED = sleduje (u veřejného účtu hned, u soukromého po schválení), REQUESTED = žádost čeká na schválení.
-- Přátelé = vzájemné schválené sledování (odvozuje se, neukládá se).
CREATE TABLE follows (
    id           BIGINT      NOT NULL AUTO_INCREMENT,
    follower_id  BIGINT      NOT NULL,
    followed_id  BIGINT      NOT NULL,
    status       VARCHAR(10) NOT NULL,
    created_at   DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    approved_at  DATETIME(6) NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_follow UNIQUE (follower_id, followed_id),
    CONSTRAINT ck_follow_status CHECK (status IN ('APPROVED', 'REQUESTED')),
    CONSTRAINT ck_follow_not_self CHECK (follower_id <> followed_id),
    CONSTRAINT fk_follow_follower FOREIGN KEY (follower_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_follow_followed FOREIGN KEY (followed_id) REFERENCES users (id) ON DELETE CASCADE,
    INDEX ix_follow_followed (followed_id, status),
    INDEX ix_follow_follower (follower_id, status)
);

-- přátelé: schválené sledování v obou směrech
INSERT INTO follows (follower_id, followed_id, status, created_at, approved_at)
SELECT requester_id, addressee_id, 'APPROVED', created_at, COALESCE(accepted_at, created_at) FROM friendships WHERE status = 'ACCEPTED';
INSERT INTO follows (follower_id, followed_id, status, created_at, approved_at)
SELECT addressee_id, requester_id, 'APPROVED', created_at, COALESCE(accepted_at, created_at) FROM friendships WHERE status = 'ACCEPTED';

-- jednostranné sledování: u veřejného profilu platí hned, u ostatních je z něj žádost ke schválení
INSERT INTO follows (follower_id, followed_id, status, created_at, approved_at)
SELECT f.requester_id, f.addressee_id,
       CASE WHEN s.profile_visibility = 'PUBLIC' THEN 'APPROVED' ELSE 'REQUESTED' END,
       f.created_at,
       CASE WHEN s.profile_visibility = 'PUBLIC' THEN f.created_at ELSE NULL END
FROM friendships f LEFT JOIN user_settings s ON s.user_id = f.addressee_id
WHERE f.status = 'PENDING';

DROP TABLE friendships;

-- soukromí: „jen přátelé“ je teď soukromý účet, který vidí schválení sledující
ALTER TABLE user_settings DROP CHECK ck_user_settings_visibility;
UPDATE user_settings SET profile_visibility = 'FOLLOWERS' WHERE profile_visibility = 'FRIENDS';
ALTER TABLE user_settings ALTER COLUMN profile_visibility SET DEFAULT 'FOLLOWERS';
ALTER TABLE user_settings ADD CONSTRAINT ck_user_settings_visibility CHECK (profile_visibility IN ('PUBLIC', 'FOLLOWERS', 'PRIVATE'));

-- komu se ukazuje aktivita: sledujícím místo přátel
ALTER TABLE user_settings DROP CHECK ck_user_settings_activity_audience;
UPDATE user_settings SET activity_audience = 'FOLLOWERS' WHERE activity_audience = 'FRIENDS';
ALTER TABLE user_settings ALTER COLUMN activity_audience SET DEFAULT 'FOLLOWERS';
ALTER TABLE user_settings ADD CONSTRAINT ck_user_settings_activity_audience CHECK (activity_audience IN ('ONLY_ME', 'FOLLOWERS', 'EVERYONE'));
