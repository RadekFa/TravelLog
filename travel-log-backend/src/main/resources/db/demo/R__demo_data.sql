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
  (31, 'test@test.com', '$2a$10$Nc6x.e18u4rUr1ikQrKTnuw3PKinAcAO5qEyjFf36Cd6EvOjX1aaG', 'Test Test', 'test_test', '2012-01-01', 'ROLE_USER', '2026-01-01 12:00:00'),
  (32, 'admin@admin.com', '$2a$10$ZM4ges/LxkJ82PHVk3zbsuDrr4Gi5IVpJL59B7xIp5Fqe7.Z/Jaeq', 'Admin Admin', 'admin', '2006-01-01', 'ROLE_ADMIN', '2026-01-01 12:00:00'),
  (39, 'example@exaple.cz', '$2a$10$3mdYyAc60HpvMtZk93i.jee7/7hC06cSoUepA1YQx8nletPFF3Yt.', 'Example example', 'example', '2002-01-01', 'ROLE_USER', '2026-01-01 12:00:00');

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
  (31, false, false, 44, 'en'),
  (32, true, false, 20, 'en'),
  (39, true, false, 20, 'en');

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
  (115, 30, 'hr', '2026-05-15', '2026-05-22', '2026-05-22 20:00:00'),
  (121, 31, 'de', '2026-05-04', '2026-05-07', '2026-05-07 20:00:00'),
  (123, 31, 'ca', '2026-02-09', '2026-02-12', '2026-02-12 20:00:00'),
  (132, 31, 'au', '2026-05-18', '2026-05-19', '2026-05-19 20:00:00'),
  (136, 31, 'us', '2026-05-11', '2026-05-15', '2026-05-15 20:00:00'),
  (150, 31, 'ls', '2026-05-28', '2026-05-30', '2026-05-30 20:00:00');

-- Sociální modul (modelové scénáře pro účet test_test, id 31).
-- Soukromí demo účtů se nastavuje příkazem UPDATE, takže se obnoví při každé změně tohoto souboru.
UPDATE user_settings SET profile_visibility = 'PUBLIC' WHERE user_id IN (4, 9, 10, 14);
UPDATE user_settings SET profile_visibility = 'PRIVATE' WHERE user_id IN (5, 12);

-- sledování (přátelé = vzájemné sledování): test_test se sleduje s emma2 (soukromý účet), hans3 (veřejný) a yuki4 (jen já);
-- carlos5 a pierre6 žádají o sledování test_test, test_test žádá ahmed7
INSERT IGNORE INTO follows (follower_id, followed_id, status, created_at, approved_at) VALUES
  (31, 3, 'APPROVED', '2025-03-01 10:00:00', '2025-03-01 18:00:00'),
  (3, 31, 'APPROVED', '2025-03-01 10:00:00', '2025-03-01 18:00:00'),
  (4, 31, 'APPROVED', '2025-04-12 09:00:00', '2025-04-12 21:00:00'),
  (31, 4, 'APPROVED', '2025-04-12 09:00:00', '2025-04-12 21:00:00'),
  (31, 5, 'APPROVED', '2025-05-20 14:00:00', '2025-05-21 08:00:00'),
  (5, 31, 'APPROVED', '2025-05-20 14:00:00', '2025-05-21 08:00:00'),
  (6, 31, 'REQUESTED', '2026-11-20 16:30:00', NULL),
  (7, 31, 'REQUESTED', '2026-11-25 11:15:00', NULL),
  (31, 8, 'REQUESTED', '2026-11-22 19:45:00', NULL),
  (3, 4, 'APPROVED', '2024-08-01 12:00:00', '2024-08-02 12:00:00'),
  (4, 3, 'APPROVED', '2024-08-01 12:00:00', '2024-08-02 12:00:00'),
  (3, 9, 'APPROVED', '2024-09-10 12:00:00', '2024-09-10 15:00:00'),
  (9, 3, 'APPROVED', '2024-09-10 12:00:00', '2024-09-10 15:00:00'),
  (4, 10, 'APPROVED', '2025-01-05 12:00:00', '2025-01-06 12:00:00'),
  (10, 4, 'APPROVED', '2025-01-05 12:00:00', '2025-01-06 12:00:00'),
  (11, 3, 'REQUESTED', '2026-10-01 12:00:00', NULL);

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

-- Plánované trasy účtu test_test (vysoká id, aby se nestřetla s trasami vytvořenými v aplikaci).
-- Skandinávie už proběhla a lze ji dokončit (převést na cesty); Balkán je v budoucnu; Japonsko a Korea nemá data.
INSERT IGNORE INTO planned_routes (id, user_id, name, planned_start, planned_end, note, created_at) VALUES
  (9001, 31, 'Balkán 2027', '2027-07-01', '2027-07-20', 'Pobřeží Jadranu a hory Černé Hory.', '2026-11-01 18:00:00'),
  (9002, 31, 'Japonsko a Korea', NULL, NULL, NULL, '2026-11-10 20:30:00'),
  (9003, 31, 'Skandinávie 2026', '2026-08-01', '2026-08-12', NULL, '2026-06-15 09:00:00');

INSERT IGNORE INTO route_stops (id, route_id, position, country_code, arrival_date, departure_date) VALUES
  (9001, 9001, 0, 'hr', '2027-07-01', '2027-07-06'),
  (9002, 9001, 1, 'ba', '2027-07-06', '2027-07-09'),
  (9003, 9001, 2, 'me', '2027-07-09', '2027-07-14'),
  (9004, 9001, 3, 'al', '2027-07-14', '2027-07-20'),
  (9005, 9002, 0, 'jp', NULL, NULL),
  (9006, 9002, 1, 'kr', NULL, NULL),
  (9007, 9003, 0, 'no', '2026-08-01', '2026-08-05'),
  (9008, 9003, 1, 'se', '2026-08-05', '2026-08-09'),
  (9009, 9003, 2, 'fi', '2026-08-09', '2026-08-12');

-- Ukázkový deník účtu test_test: Německo je popsané den po dni, v USA jeden den chybí.
-- INSERT IGNORE přeskočí zápisky, pokud uživatel cestu mezitím smazal.
INSERT IGNORE INTO trip_entries (id, visit_id, entry_date, title, text, mood, place_name, latitude, longitude, created_at) VALUES
  (9001, 121, '2026-05-04', 'Příjezd do Berlína', 'Braniborská brána večer, procházka podél Sprévy a první currywurst.', 'AMAZING', 'Berlín', 52.524370, 13.410530, '2026-05-04 22:00:00'),
  (9002, 121, '2026-05-05', 'Zámky v Postupimi', 'Sanssouci a zahrady – celý den pěšky, nohy bolí, ale stálo to za to.', 'TIRED', 'Postupim', 52.398860, 13.065660, '2026-05-05 21:30:00'),
  (9003, 121, '2026-05-06', 'Florencie na Labi', 'Frauenkirche, Zwinger a večerní výhled z terasy Brühl.', 'HAPPY', 'Drážďany', 51.050890, 13.737890, '2026-05-06 22:15:00'),
  (9004, 121, '2026-05-07', 'Lipsko a cesta domů', 'Káva na Marktu, Bachův kostel sv. Tomáše a vlak zpátky.', 'NEUTRAL', 'Lipsko', 51.339620, 12.371290, '2026-05-07 20:00:00'),
  (9005, 136, '2026-05-11', 'New York!', 'Times Square v noci je přesně tak přeplněný, jak se říká.', 'AMAZING', 'New York', 40.714270, -74.005970, '2026-05-11 23:30:00'),
  (9006, 136, '2026-05-12', NULL, 'Central Park na kole a večer muzikál na Broadwayi.', 'HAPPY', 'New York', 40.714270, -74.005970, '2026-05-12 23:00:00'),
  (9007, 136, '2026-05-13', 'Výlet do Bostonu', 'Freedom Trail a humří rolka v přístavu.', 'HAPPY', 'Boston', 42.358430, -71.059770, '2026-05-13 22:00:00'),
  (9008, 136, '2026-05-15', 'Poslední den', 'Brooklynský most za východu slunce, pak hurá na letiště.', 'TIRED', 'New York', 40.714270, -74.005970, '2026-05-15 12:00:00');

-- Ukázkový seznam přání účtu test_test: USA byly na seznamu před cestou v květnu 2026 (splněný sen).
INSERT IGNORE INTO wishlist_items (id, user_id, country_code, created_at) VALUES
  (9001, 31, 'us', '2026-01-15 20:00:00'),
  (9002, 31, 'jp', '2026-02-02 21:10:00'),
  (9003, 31, 'is', '2026-03-08 19:30:00'),
  (9004, 31, 'pe', '2026-06-20 18:45:00'),
  (9005, 31, 'nz', '2026-09-01 22:00:00');
