-- Propojení tras s cestami: cesta si pamatuje trasu, ze které vznikla převodem zastávek.
-- Zastávky v budoucnu se převedou na naplánované cesty (odpočet), proběhlé na běžné cesty.
-- Smazáním trasy cesty zůstanou, jen ztratí odkaz.

ALTER TABLE user_visited_countries
    ADD COLUMN route_id BIGINT NULL,
    ADD CONSTRAINT fk_visit_route FOREIGN KEY (route_id) REFERENCES planned_routes (id) ON DELETE SET NULL;
