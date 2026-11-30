-- Videa u cest mají vlastní úspěchy; do úspěchů a bodů za fotky se nepočítají.
INSERT INTO achievements (code, type, requirement_value, target_continents) VALUES
  ('first_video', 'VIDEOS_UPLOADED', 1, NULL),
  ('director', 'VIDEOS_UPLOADED', 10, NULL);
