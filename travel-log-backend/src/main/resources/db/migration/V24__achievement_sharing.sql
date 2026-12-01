-- Sdílení úspěchu do přehledu Aktivita: úspěchy se ostatním ukazují jen tehdy, když je uživatel sám sdílí
-- (s volitelným popiskem); NULL = nesdílený úspěch.
ALTER TABLE user_achievements
    ADD COLUMN shared_at DATETIME(6) NULL,
    ADD COLUMN share_note VARCHAR(280) NULL;
