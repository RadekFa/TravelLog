-- Komu se zobrazuje aktivita uživatele (nové cesty a úspěchy) v přehledu Aktivita.
-- FRIENDS = jen přátelům, EVERYONE = i ostatním cestovatelům v přehledu „Vše“
-- (platí jen s veřejným profilem, jinak by cizí uživatel cestu z přehledu neotevřel)
ALTER TABLE user_settings
    ADD COLUMN activity_audience VARCHAR(10) NOT NULL DEFAULT 'FRIENDS',
    ADD CONSTRAINT ck_user_settings_activity_audience CHECK (activity_audience IN ('FRIENDS', 'EVERYONE'));
