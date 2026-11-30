-- Sdílení aktivity nově i „jen mně“: nové cesty a úspěchy se v přehledu Aktivita neukážou nikomu
-- (profil zůstává viditelný podle profile_visibility)
ALTER TABLE user_settings DROP CHECK ck_user_settings_activity_audience;
ALTER TABLE user_settings
    ADD CONSTRAINT ck_user_settings_activity_audience CHECK (activity_audience IN ('ONLY_ME', 'FRIENDS', 'EVERYONE'));
