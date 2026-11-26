package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.Country;
import org.springframework.data.jpa.repository.JpaRepository;

/*
rozhraní pro správu číselníku zemí v databázi
primárním klíčem je iso kód státu, detail se proto načítá metodou findById
slouží jako zdroj dat pro interaktivní mapu a výběr navštívených míst
*/
public interface CountryRepository extends JpaRepository<Country, String> {
}
