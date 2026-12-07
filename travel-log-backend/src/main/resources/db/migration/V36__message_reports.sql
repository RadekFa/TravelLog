-- Nahlášení soukromé zprávy. Zpráva nepatří k žádné cestě, proto trip_id smí být prázdné
-- (u cesty a komentáře ho dál vyplňuje aplikace). target_id je u zprávy id zprávy.
-- Kdo zprávu nahlásí, musí být účastníkem konverzace; administrátor uvidí jen nahlášenou zprávu, ne celou konverzaci.
ALTER TABLE content_reports MODIFY trip_id BIGINT NULL;
ALTER TABLE content_reports DROP CHECK ck_report_target;
ALTER TABLE content_reports ADD CONSTRAINT ck_report_target CHECK (target_type IN ('TRIP', 'COMMENT', 'MESSAGE'));
