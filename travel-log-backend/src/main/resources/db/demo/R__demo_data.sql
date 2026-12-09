-- Demo data pro vývoj a testování modelových scénářů (převzato z původní vývojové DB).
-- Repeatable migrace: Flyway ji spouští po všech verzovaných migracích a znovu při každé změně souboru,
-- proto jsou všechny příkazy idempotentní (INSERT IGNORE).
-- V produkci se nespouští, viz spring.flyway.locations v application.properties.

INSERT IGNORE INTO users (id, email, password, full_name, username, birth_date, role, created_at) VALUES
  (3, 'emma2@travel.com', '$2a$10$X598l7Y4B2wP6X0M6X3OeeYgK2A5Y8m9x1W2z3o4v5b6n7m8q9w0e', 'Emma Johnson', 'emma2', '1988-11-02', 'ROLE_USER', '2019-01-01 12:00:00'),
  (4, 'hans3@travel.com', '$2a$10$X598l7Y4B2wP6X0M6X3OeeYgK2A5Y8m9x1W2z3o4v5b6n7m8q9w0e', 'Hans Müller', 'hans3', '1995-01-20', 'ROLE_USER', '2020-01-01 12:00:00'),
  (5, 'yuki4@travel.com', '$2a$10$X598l7Y4B2wP6X0M6X3OeeYgK2A5Y8m9x1W2z3o4v5b6n7m8q9w0e', 'Yuki Tanaka', 'yuki4', '2000-07-14', 'ROLE_USER', '2020-01-01 12:00:00'),
  (6, 'carlos5@travel.com', '$2a$10$X598l7Y4B2wP6X0M6X3OeeYgK2A5Y8m9x1W2z3o4v5b6n7m8q9w0e', 'Carlos Rodriguez', 'carlos5', '1990-03-30', 'ROLE_USER', '2020-01-01 12:00:00'),
  (7, 'pierre6@travel.com', '$2a$10$X598l7Y4B2wP6X0M6X3OeeYgK2A5Y8m9x1W2z3o4v5b6n7m8q9w0e', 'Pierre Dubois', 'pierre6', '1993-09-18', 'ROLE_USER', '2021-01-01 12:00:00'),
  (8, 'ahmed7@travel.com', '$2a$10$X598l7Y4B2wP6X0M6X3OeeYgK2A5Y8m9x1W2z3o4v5b6n7m8q9w0e', 'Ahmed Al-Mansoor', 'ahmed7', '1986-12-05', 'ROLE_USER', '2021-01-01 12:00:00'),
  (9, 'elena8@travel.com', '$2a$10$X598l7Y4B2wP6X0M6X3OeeYgK2A5Y8m9x1W2z3o4v5b6n7m8q9w0e', 'Elena Petrova', 'elena8', '1997-05-22', 'ROLE_USER', '2021-01-01 12:00:00'),
  (10, 'sven9@travel.com', '$2a$10$X598l7Y4B2wP6X0M6X3OeeYgK2A5Y8m9x1W2z3o4v5b6n7m8q9w0e', 'Sven Larsson', 'sven9', '1991-02-11', 'ROLE_USER', '2021-01-01 12:00:00'),
  (11, 'fabio10@travel.com', '$2a$10$X598l7Y4B2wP6X0M6X3OeeYgK2A5Y8m9x1W2z3o4v5b6n7m8q9w0e', 'Fabio Rossi', 'fabio10', '1989-08-08', 'ROLE_USER', '2022-01-01 12:00:00'),
  (12, 'chloe11@travel.com', '$2a$10$X598l7Y4B2wP6X0M6X3OeeYgK2A5Y8m9x1W2z3o4v5b6n7m8q9w0e', 'Chloe Brown', 'chloe11', '1996-06-25', 'ROLE_USER', '2022-01-01 12:00:00'),
  (13, 'liam12@travel.com', '$2a$10$X598l7Y4B2wP6X0M6X3OeeYgK2A5Y8m9x1W2z3o4v5b6n7m8q9w0e', 'Liam Wilson', 'liam12', '1994-10-12', 'ROLE_USER', '2022-01-01 12:00:00'),
  (14, 'john13@travel.com', '$2a$10$X598l7Y4B2wP6X0M6X3OeeYgK2A5Y8m9x1W2z3o4v5b6n7m8q9w0e', 'John Doe', 'john13', '1993-01-01', 'ROLE_USER', '2022-01-01 12:00:00'),
  (17, 'yuki16@travel.com', '$2a$10$X598l7Y4B2wP6X0M6X3OeeYgK2A5Y8m9x1W2z3o4v5b6n7m8q9w0e', 'Yuki Sato', 'yuki16', '1999-12-31', 'ROLE_USER', '2023-01-01 12:00:00'),
  (18, 'carlos17@travel.com', '$2a$10$X598l7Y4B2wP6X0M6X3OeeYgK2A5Y8m9x1W2z3o4v5b6n7m8q9w0e', 'Carlos Gomez', 'carlos17', '1991-04-20', 'ROLE_USER', '2023-01-01 12:00:00'),
  (19, 'pierre18@travel.com', '$2a$10$X598l7Y4B2wP6X0M6X3OeeYgK2A5Y8m9x1W2z3o4v5b6n7m8q9w0e', 'Pierre Martin', 'pierre18', '1992-07-07', 'ROLE_USER', '2024-01-01 12:00:00'),
  (20, 'ahmed19@travel.com', '$2a$10$X598l7Y4B2wP6X0M6X3OeeYgK2A5Y8m9x1W2z3o4v5b6n7m8q9w0e', 'Ahmed Hassan', 'ahmed19', '1985-10-10', 'ROLE_USER', '2024-01-01 12:00:00'),
  (21, 'elena20@travel.com', '$2a$10$X598l7Y4B2wP6X0M6X3OeeYgK2A5Y8m9x1W2z3o4v5b6n7m8q9w0e', 'Elena Dimitrova', 'elena20', '1994-01-15', 'ROLE_USER', '2024-01-01 12:00:00'),
  (22, 'sven21@travel.com', '$2a$10$X598l7Y4B2wP6X0M6X3OeeYgK2A5Y8m9x1W2z3o4v5b6n7m8q9w0e', 'Sven Andersson', 'sven21', '1993-06-16', 'ROLE_USER', '2024-01-01 12:00:00'),
  (23, 'fabio22@travel.com', '$2a$10$X598l7Y4B2wP6X0M6X3OeeYgK2A5Y8m9x1W2z3o4v5b6n7m8q9w0e', 'Fabio Marino', 'fabio22', '1990-11-20', 'ROLE_USER', '2024-01-01 12:00:00'),
  (24, 'chloe23@travel.com', '$2a$10$X598l7Y4B2wP6X0M6X3OeeYgK2A5Y8m9x1W2z3o4v5b6n7m8q9w0e', 'Chloe Jones', 'chloe23', '1997-02-12', 'ROLE_USER', '2025-01-01 12:00:00'),
  (25, 'liam24@travel.com', '$2a$10$X598l7Y4B2wP6X0M6X3OeeYgK2A5Y8m9x1W2z3o4v5b6n7m8q9w0e', 'Liam Davies', 'liam24', '1995-09-09', 'ROLE_USER', '2025-01-01 12:00:00'),
  (26, 'clara25@travel.com', '$2a$10$X598l7Y4B2wP6X0M6X3OeeYgK2A5Y8m9x1W2z3o4v5b6n7m8q9w0e', 'Clara Oswald', 'clara25', '1996-04-04', 'ROLE_USER', '2025-01-01 12:00:00'),
  (29, 'bruce28@travel.com', '$2a$10$X598l7Y4B2wP6X0M6X3OeeYgK2A5Y8m9x1W2z3o4v5b6n7m8q9w0e', 'Bruce Wayne', 'bruce28', '1980-02-19', 'ROLE_USER', '2026-01-01 12:00:00'),
  (30, 'clark29@travel.com', '$2a$10$X598l7Y4B2wP6X0M6X3OeeYgK2A5Y8m9x1W2z3o4v5b6n7m8q9w0e', 'Clark Kent', 'clark29', '1982-06-10', 'ROLE_USER', '2026-01-01 12:00:00'),
  (32, 'admin@admin.com', '$2a$10$ZM4ges/LxkJ82PHVk3zbsuDrr4Gi5IVpJL59B7xIp5Fqe7.Z/Jaeq', 'Admin Admin', 'admin', '2006-01-01', 'ROLE_ADMIN', '2026-01-01 12:00:00');

-- profilové fotky jsou od migrace V5 soubory v úložišti, demo uživatelé je nemají
INSERT IGNORE INTO user_settings (user_id, notifications_enabled, dark_mode_enabled, travel_goal, language) VALUES
  (3, true, true, 20, 'en'),
  (4, true, true, 20, 'en'),
  (5, true, true, 20, 'en'),
  (6, true, true, 20, 'en'),
  (7, true, true, 20, 'en'),
  (8, true, true, 20, 'en'),
  (9, true, true, 20, 'en'),
  (10, true, true, 20, 'en'),
  (11, true, true, 20, 'en'),
  (12, true, true, 20, 'en'),
  (13, true, true, 20, 'en'),
  (14, true, true, 20, 'en'),
  (17, true, true, 20, 'en'),
  (18, true, true, 20, 'en'),
  (19, true, true, 20, 'en'),
  (20, true, true, 20, 'en'),
  (21, true, true, 20, 'en'),
  (22, true, true, 20, 'en'),
  (23, true, true, 20, 'en'),
  (24, true, true, 20, 'en'),
  (25, true, true, 20, 'en'),
  (26, true, true, 20, 'en'),
  (29, true, true, 20, 'en'),
  (30, true, true, 20, 'en'),
  (32, true, false, 20, 'en');

INSERT IGNORE INTO user_visited_countries (id, user_id, country_code, arrival_date, departure_date, created_at) VALUES
  (3, 3, 'al', '2019-05-01', '2019-05-10', '2019-05-10 20:00:00'),
  (4, 3, 'hr', '2019-06-15', '2019-06-30', '2019-06-30 20:00:00'),
  (6, 3, 'fi', '2019-08-05', '2019-08-12', '2019-08-12 20:00:00'),
  (7, 4, 'de', '2019-09-12', '2019-09-19', '2019-09-19 20:00:00'),
  (9, 3, 'ad', '2019-11-20', '2019-11-27', '2019-11-27 20:00:00'),
  (10, 5, 'ba', '2019-12-20', '2019-12-30', '2019-12-30 20:00:00'),
  (12, 3, 'by', '2019-06-01', '2019-06-14', '2019-06-14 20:00:00'),
  (15, 3, 'dk', '2019-07-04', '2019-07-18', '2019-07-18 20:00:00'),
  (16, 4, 'by', '2020-01-15', '2020-01-22', '2020-01-22 20:00:00'),
  (18, 4, 'at', '2020-06-12', '2020-06-19', '2020-06-19 20:00:00'),
  (19, 5, 'ad', '2020-07-20', '2020-07-27', '2020-07-27 20:00:00'),
  (20, 6, 'bg', '2020-08-03', '2020-08-10', '2020-08-10 20:00:00'),
  (22, 7, 'be', '2021-07-04', '2021-07-14', '2021-07-14 20:00:00'),
  (23, 8, 'al', '2021-08-12', '2021-08-19', '2021-08-19 20:00:00'),
  (24, 9, 'fi', '2021-08-22', '2021-08-29', '2021-08-29 20:00:00'),
  (26, 3, 'ad', '2022-04-14', '2022-04-21', '2022-04-21 20:00:00'),
  (27, 4, 'hr', '2022-05-01', '2022-05-08', '2022-05-08 20:00:00'),
  (28, 6, 'ee', '2022-06-20', '2022-07-02', '2022-07-02 20:00:00'),
  (29, 10, 'ba', '2022-07-11', '2022-07-18', '2022-07-18 20:00:00'),
  (30, 11, 'by', '2022-07-25', '2022-08-04', '2022-08-04 20:00:00'),
  (31, 12, 'al', '2022-08-10', '2022-08-17', '2022-08-17 20:00:00'),
  (32, 13, 'cz', '2022-09-05', '2022-09-12', '2022-09-12 20:00:00'),
  (33, 14, 'gr', '2022-10-02', '2022-10-09', '2022-10-09 20:00:00'),
  (35, 7, 'fi', '2022-06-05', '2022-06-12', '2022-06-12 20:00:00'),
  (36, 5, 'al', '2022-08-18', '2022-08-25', '2022-08-25 20:00:00'),
  (37, 7, 'be', '2023-01-05', '2023-01-12', '2023-01-12 20:00:00'),
  (39, 3, 'bg', '2023-04-10', '2023-04-17', '2023-04-17 20:00:00'),
  (40, 4, 'ad', '2023-05-01', '2023-05-08', '2023-05-08 20:00:00'),
  (41, 9, 'ee', '2023-05-22', '2023-05-29', '2023-05-29 20:00:00'),
  (42, 11, 'fr', '2023-06-14', '2023-06-21', '2023-06-21 20:00:00'),
  (43, 12, 'ba', '2023-06-28', '2023-07-08', '2023-07-08 20:00:00'),
  (46, 17, 'hr', '2023-08-02', '2023-08-16', '2023-08-16 20:00:00'),
  (47, 18, 'dk', '2023-08-20', '2023-08-27', '2023-08-27 20:00:00'),
  (48, 6, 'fi', '2023-09-10', '2023-09-17', '2023-09-17 20:00:00'),
  (49, 13, 'by', '2023-10-05', '2023-10-12', '2023-10-12 20:00:00'),
  (50, 14, 'gr', '2023-10-24', '2023-10-31', '2023-10-31 20:00:00'),
  (51, 8, 'ad', '2023-07-12', '2023-07-19', '2023-07-19 20:00:00'),
  (52, 10, 'cz', '2023-08-05', '2023-08-12', '2023-08-12 20:00:00'),
  (54, 17, 'ee', '2023-11-03', '2023-11-10', '2023-11-10 20:00:00'),
  (55, 9, 'cz', '2024-01-10', '2024-01-17', '2024-01-17 20:00:00'),
  (56, 3, 'gr', '2024-02-20', '2024-02-27', '2024-02-27 20:00:00'),
  (57, 5, 'ba', '2024-03-12', '2024-03-19', '2024-03-19 20:00:00'),
  (58, 7, 'al', '2024-04-05', '2024-04-12', '2024-04-12 20:00:00'),
  (59, 11, 'ad', '2024-05-01', '2024-05-10', '2024-05-10 20:00:00'),
  (60, 12, 'hr', '2024-05-18', '2024-05-25', '2024-05-25 20:00:00'),
  (61, 14, 'fr', '2024-06-02', '2024-06-09', '2024-06-09 20:00:00'),
  (62, 19, 'by', '2024-06-15', '2024-06-22', '2024-06-22 20:00:00'),
  (63, 20, 'be', '2024-07-01', '2024-07-12', '2024-07-12 20:00:00'),
  (64, 21, 'ee', '2024-07-14', '2024-07-21', '2024-07-21 20:00:00'),
  (65, 22, 'dk', '2024-07-25', '2024-08-04', '2024-08-04 20:00:00'),
  (66, 23, 'fi', '2024-08-02', '2024-08-09', '2024-08-09 20:00:00'),
  (69, 18, 'de', '2024-09-10', '2024-09-17', '2024-09-17 20:00:00'),
  (71, 4, 'ba', '2024-10-18', '2024-10-25', '2024-10-25 20:00:00'),
  (72, 8, 'gr', '2024-11-02', '2024-11-09', '2024-11-09 20:00:00'),
  (73, 19, 'ad', '2024-07-20', '2024-07-27', '2024-07-27 20:00:00'),
  (74, 20, 'cz', '2024-08-15', '2024-08-22', '2024-08-22 20:00:00'),
  (75, 22, 'at', '2024-09-05', '2024-09-12', '2024-09-12 20:00:00'),
  (76, 23, 'al', '2024-12-20', '2024-12-28', '2024-12-28 20:00:00'),
  (77, 4, 'fi', '2025-01-05', '2025-01-12', '2025-01-12 20:00:00'),
  (79, 6, 'ad', '2025-03-20', '2025-03-27', '2025-03-27 20:00:00'),
  (80, 10, 'de', '2025-04-11', '2025-04-18', '2025-04-18 20:00:00'),
  (81, 13, 'al', '2025-05-01', '2025-05-08', '2025-05-08 20:00:00'),
  (83, 17, 'cz', '2025-06-02', '2025-06-12', '2025-06-12 20:00:00'),
  (84, 21, 'fr', '2025-06-18', '2025-06-25', '2025-06-25 20:00:00'),
  (85, 24, 'by', '2025-06-28', '2025-07-05', '2025-07-05 20:00:00'),
  (86, 25, 'at', '2025-07-04', '2025-07-14', '2025-07-14 20:00:00'),
  (87, 26, 'ee', '2025-07-18', '2025-07-25', '2025-07-25 20:00:00'),
  (89, 19, 'gr', '2025-08-12', '2025-08-19', '2025-08-19 20:00:00'),
  (90, 20, 'ba', '2025-08-22', '2025-09-02', '2025-09-02 20:00:00'),
  (91, 22, 'ad', '2025-09-05', '2025-09-12', '2025-09-12 20:00:00'),
  (92, 23, 'bg', '2025-09-18', '2025-09-25', '2025-09-25 20:00:00'),
  (93, 3, 'dk', '2025-10-02', '2025-10-09', '2025-10-09 20:00:00'),
  (94, 5, 'al', '2025-10-15', '2025-10-22', '2025-10-22 20:00:00'),
  (95, 12, 'fr', '2025-11-05', '2025-11-12', '2025-11-12 20:00:00'),
  (96, 24, 'hr', '2025-08-15', '2025-08-22', '2025-08-22 20:00:00'),
  (97, 25, 'de', '2025-09-01', '2025-09-08', '2025-09-08 20:00:00'),
  (98, 26, 'be', '2025-10-10', '2025-10-17', '2025-10-17 20:00:00'),
  (101, 4, 'al', '2026-01-03', '2026-01-10', '2026-01-10 20:00:00'),
  (102, 4, 'gr', '2026-01-20', '2026-01-27', '2026-01-27 20:00:00'),
  (103, 11, 'bg', '2026-02-05', '2026-02-12', '2026-02-12 20:00:00'),
  (104, 18, 'ad', '2026-02-18', '2026-02-25', '2026-02-25 20:00:00'),
  (105, 22, 'cz', '2026-03-02', '2026-03-09', '2026-03-09 20:00:00'),
  (106, 25, 'ba', '2026-03-15', '2026-03-22', '2026-03-22 20:00:00'),
  (108, 29, 'at', '2026-04-12', '2026-04-19', '2026-04-19 20:00:00'),
  (109, 30, 'ee', '2026-04-25', '2026-05-02', '2026-05-02 20:00:00'),
  (110, 14, 'be', '2026-02-10', '2026-02-17', '2026-02-17 20:00:00'),
  (111, 19, 'fr', '2026-03-22', '2026-03-29', '2026-03-29 20:00:00'),
  (112, 26, 'dk', '2026-04-05', '2026-04-12', '2026-04-12 20:00:00'),
  (114, 29, 'al', '2026-05-10', '2026-05-17', '2026-05-17 20:00:00'),
  (115, 30, 'hr', '2026-05-15', '2026-05-22', '2026-05-22 20:00:00');

-- Sociální modul: sledování mezi demo účty.
-- Soukromí demo účtů se nastavuje příkazem UPDATE, takže se obnoví při každé změně tohoto souboru.
UPDATE user_settings SET profile_visibility = 'PUBLIC' WHERE user_id IN (4, 9, 10, 14);
UPDATE user_settings SET profile_visibility = 'PRIVATE' WHERE user_id IN (5, 12);

-- sledování (přátelé = vzájemné sledování): emma2 se sleduje s hans3 a elena8, hans3 se sleduje se sven9; fabio10 žádá o sledování emma2
INSERT IGNORE INTO follows (follower_id, followed_id, status, created_at, approved_at) VALUES
  (3, 4, 'APPROVED', '2024-08-01 12:00:00', '2024-08-02 12:00:00'),
  (4, 3, 'APPROVED', '2024-08-01 12:00:00', '2024-08-02 12:00:00'),
  (3, 9, 'APPROVED', '2024-09-10 12:00:00', '2024-09-10 15:00:00'),
  (9, 3, 'APPROVED', '2024-09-10 12:00:00', '2024-09-10 15:00:00'),
  (4, 10, 'APPROVED', '2025-01-05 12:00:00', '2025-01-06 12:00:00'),
  (10, 4, 'APPROVED', '2025-01-05 12:00:00', '2025-01-06 12:00:00'),
  (11, 3, 'REQUESTED', '2026-10-01 12:00:00', NULL);

-- Plánované trasy demo účtu emma2 (id od 9101, aby se nestřetla s trasami vytvořenými v aplikaci).
-- Skandinávie a Pobaltí jsou v budoucnu, Jižní Amerika nemá data, Alpy už proběhly a lze je dokončit (převést na cesty).
INSERT IGNORE INTO planned_routes (id, user_id, name, planned_start, planned_end, note, created_at) VALUES
  (9101, 3, 'Skandinávie 2027', '2027-08-02', '2027-08-16', 'Vlakem z Kodaně do Stockholmu, pak trajektem a autem po fjordech.', '2026-10-12 20:15:00'),
  (9102, 3, 'Pobaltí vlakem', '2027-05-14', '2027-05-23', 'Vilnius, Riga a Tallinn, na závěr možná trajekt do Helsinek.', '2026-11-03 19:40:00'),
  (9103, 3, 'Jednou: Jižní Amerika', NULL, NULL, 'Machu Picchu, solná pláň Uyuni a poušť Atacama.', '2025-11-20 21:05:00'),
  (9104, 3, 'Alpy v létě 2026', '2026-08-03', '2026-08-12', NULL, '2026-05-02 18:30:00');

INSERT IGNORE INTO route_stops (id, route_id, position, country_code, arrival_date, departure_date) VALUES
  (9101, 9101, 0, 'dk', '2027-08-02', '2027-08-05'),
  (9102, 9101, 1, 'se', '2027-08-05', '2027-08-09'),
  (9103, 9101, 2, 'no', '2027-08-09', '2027-08-16'),
  (9104, 9102, 0, 'lt', '2027-05-14', '2027-05-17'),
  (9105, 9102, 1, 'lv', '2027-05-17', '2027-05-20'),
  (9106, 9102, 2, 'ee', '2027-05-20', '2027-05-23'),
  (9107, 9103, 0, 'pe', NULL, NULL),
  (9108, 9103, 1, 'bo', NULL, NULL),
  (9109, 9103, 2, 'cl', NULL, NULL),
  (9110, 9104, 0, 'at', '2026-08-03', '2026-08-07'),
  (9111, 9104, 1, 'li', '2026-08-07', '2026-08-08'),
  (9112, 9104, 2, 'ch', '2026-08-08', '2026-08-12');

-- Deník demo účtu emma2: Řecko 2024 (cesta 56) je popsané den po dni, v Dánsku 2025 (cesta 93) jsou jen čtyři dny.
-- INSERT IGNORE přeskočí zápisky, pokud uživatel cestu mezitím smazal.
INSERT IGNORE INTO trip_entries (id, visit_id, entry_date, title, text, mood, place_name, latitude, longitude, created_at) VALUES
  (9101, 56, '2024-02-20', 'Přílet do Athén', 'Ubytování v Place a večer výhled na osvětlenou Akropoli z pahorku Areopagu.', 'HAPPY', 'Athény', 37.983810, 23.727539, '2024-02-20 22:30:00'),
  (9102, 56, '2024-02-21', 'Akropole', 'Ráno hned při otevření, skoro bez lidí. Odpoledne Muzeum Akropole se skleněnou podlahou.', 'AMAZING', 'Athény', 37.983810, 23.727539, '2024-02-21 21:45:00'),
  (9103, 56, '2024-02-22', 'Věštírna v Delfách', 'Autobusem do hor. Apollónův chrám nad údolím plným oliv, v muzeu bronzový vozataj.', 'HAPPY', 'Delfy', 38.482500, 22.501000, '2024-02-22 21:10:00'),
  (9104, 56, '2024-02-23', 'Nafplio', 'Přes 900 schodů na pevnost Palamidi a večer procházka po nábřeží.', 'HAPPY', 'Nafplio', 37.567300, 22.801500, '2024-02-23 22:00:00'),
  (9105, 56, '2024-02-24', 'Mykény a Epidauros', 'Lví brána a pak divadlo v Epidauru – šeptání z jeviště je slyšet až nahoře.', 'TIRED', 'Mykény', 37.730800, 22.756100, '2024-02-24 22:20:00'),
  (9106, 56, '2024-02-25', 'Ostrov Hydra', 'Trajektem na ostrov bez aut, jen oslíci a kočky. Nejhezčí den celé cesty.', 'AMAZING', 'Hydra', 37.349700, 23.464400, '2024-02-25 23:00:00'),
  (9107, 56, '2024-02-26', NULL, 'Celý den pršelo, tak jsme zůstali v Národním archeologickém muzeu.', 'NEUTRAL', 'Athény', 37.983810, 23.727539, '2024-02-26 20:30:00'),
  (9108, 56, '2024-02-27', 'Lykabettos a odlet', 'Východ slunce z Lykabettu, poslední frappé a metrem na letiště.', 'TIRED', 'Athény', 37.983810, 23.727539, '2024-02-27 13:00:00'),
  (9109, 93, '2025-10-02', 'Kodaň', 'Barevné domky v Nyhavnu a večeře v hale Reffen.', 'HAPPY', 'Kodaň', 55.676100, 12.568300, '2025-10-02 22:10:00'),
  (9110, 93, '2025-10-04', 'Vikingské lodě', 'Muzeum v Roskilde, kde jsme si vyzkoušeli veslovat na replice lodi.', 'AMAZING', 'Roskilde', 55.641900, 12.080300, '2025-10-04 21:30:00'),
  (9111, 93, '2025-10-06', 'Duhová vyhlídka', 'Galerie ARoS v Aarhusu a procházka barevným kruhem na střeše.', 'HAPPY', 'Aarhus', 56.156700, 10.210800, '2025-10-06 22:00:00'),
  (9112, 93, '2025-10-08', 'Kde se potkávají moře', 'Na mysu Grenen v Skagenu stojíš jednou nohou v Severním moři a druhou v Baltu. Ledová voda a vítr.', 'TIRED', 'Skagen', 57.720900, 10.583900, '2025-10-08 21:00:00');

-- Seznam přání demo účtu emma2: Řecko a Dánsko byly na seznamu před cestou (splněné sny), zbytek čeká.
INSERT IGNORE INTO wishlist_items (id, user_id, country_code, created_at) VALUES
  (9101, 3, 'gr', '2023-09-10 20:00:00'),
  (9102, 3, 'nz', '2024-06-12 21:15:00'),
  (9103, 3, 'pe', '2025-01-20 19:30:00'),
  (9104, 3, 'dk', '2025-05-01 18:45:00'),
  (9105, 3, 'ca', '2025-11-03 20:20:00'),
  (9106, 3, 'is', '2026-02-14 22:00:00');

-- Achievementy, na které mají demo uživatelé podle svých cest nárok.
-- datum získání = večer posledního dne poslední cesty uživatele (realistické pořadí v aktivitě přátel)
INSERT IGNORE INTO user_achievements (user_id, achievement_code, earned_at)
SELECT u.id, a.code,
       (SELECT TIMESTAMP(MAX(v.departure_date), '21:00:00') FROM user_visited_countries v WHERE v.user_id = u.id)
FROM users u
JOIN achievements a
WHERE a.requirement_value <= CASE a.type
    WHEN 'TOTAL_COUNTRIES' THEN
        (SELECT COUNT(DISTINCT v.country_code) FROM user_visited_countries v WHERE v.user_id = u.id)
    WHEN 'CONTINENT_COUNTRIES' THEN
        (SELECT COUNT(DISTINCT v.country_code) FROM user_visited_countries v
         JOIN countries c ON c.iso_code = v.country_code
         WHERE v.user_id = u.id AND FIND_IN_SET(c.continent, a.target_continents))
    WHEN 'CONTINENTS_VISITED' THEN
        (SELECT COUNT(DISTINCT c.continent) FROM user_visited_countries v
         JOIN countries c ON c.iso_code = v.country_code
         WHERE v.user_id = u.id)
END;
