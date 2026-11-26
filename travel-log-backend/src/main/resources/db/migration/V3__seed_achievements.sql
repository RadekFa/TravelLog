-- Definice achievementů. Texty a ikony jsou na frontendu pod stejným kódem.
-- target_continents: kódy kontinentů oddělené čárkou (jen pro typ CONTINENT_COUNTRIES)
INSERT INTO achievements (code, type, requirement_value, target_continents) VALUES
  ('first_step', 'TOTAL_COUNTRIES', 1, NULL),
  ('high_five', 'TOTAL_COUNTRIES', 5, NULL),
  ('double_digits', 'TOTAL_COUNTRIES', 10, NULL),
  ('jetsetter', 'TOTAL_COUNTRIES', 20, NULL),
  ('globetrotter', 'TOTAL_COUNTRIES', 30, NULL),
  ('world_legend', 'TOTAL_COUNTRIES', 50, NULL),
  ('euro_starter', 'CONTINENT_COUNTRIES', 3, 'EU'),
  ('european_expert', 'CONTINENT_COUNTRIES', 10, 'EU'),
  ('master_of_europe', 'CONTINENT_COUNTRIES', 20, 'EU'),
  ('taste_of_asia', 'CONTINENT_COUNTRIES', 2, 'AS'),
  ('far_east_explorer', 'CONTINENT_COUNTRIES', 5, 'AS'),
  ('asian_dragon', 'CONTINENT_COUNTRIES', 12, 'AS'),
  ('american_dream', 'CONTINENT_COUNTRIES', 2, 'NA'),
  ('latin_spirit', 'CONTINENT_COUNTRIES', 3, 'SA'),
  ('conqueror_of_the_americas', 'CONTINENT_COUNTRIES', 8, 'NA,SA'),
  ('african_safari', 'CONTINENT_COUNTRIES', 2, 'AF'),
  ('king_of_savanna', 'CONTINENT_COUNTRIES', 6, 'AF'),
  ('down_under', 'CONTINENT_COUNTRIES', 1, 'OC'),
  ('continent_collector', 'CONTINENTS_VISITED', 3, NULL),
  ('master_of_the_world', 'CONTINENTS_VISITED', 6, NULL);
