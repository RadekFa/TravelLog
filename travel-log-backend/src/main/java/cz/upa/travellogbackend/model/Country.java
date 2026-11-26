package cz.upa.travellogbackend.model;

import jakarta.persistence.*;
import java.util.Objects;

/*
entita reprezentující stát v číselníku zemí
primárním klíčem je kód ISO 3166-1 alpha-2 (malými písmeny, např. "cz")
uchovává pouze jazykově nezávislá data (kontinent, populace, rozloha, měna)
názvy, hlavní města a jazyky překládá frontend podle iso kódu
obrázky a vlajky se odvozují z iso kódu, proto se jejich cesty neukládají
*/
@Entity
@Table(name = "countries")
public class Country {

    @Id
    @Column(name = "iso_code", columnDefinition = "char(2)")
    private String isoCode;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, columnDefinition = "char(2)")
    private Continent continent;

    @Column(nullable = false)
    private Long population;

    @Column(name = "area_km2", nullable = false)
    private Double areaKm2;

    @Column(name = "currency_code", nullable = false, columnDefinition = "char(3)")
    private String currencyCode;

    public Country() {}

    // dvě instance představují stejný stát, pokud mají stejný iso kód
    @Override
    public boolean equals(Object o) {
        return this == o || (o instanceof Country other && isoCode != null && isoCode.equals(other.isoCode));
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(isoCode);
    }

    public String getIsoCode() { return isoCode; }
    public void setIsoCode(String isoCode) { this.isoCode = isoCode; }
    public Continent getContinent() { return continent; }
    public void setContinent(Continent continent) { this.continent = continent; }
    public Long getPopulation() { return population; }
    public void setPopulation(Long population) { this.population = population; }
    public Double getAreaKm2() { return areaKm2; }
    public void setAreaKm2(Double areaKm2) { this.areaKm2 = areaKm2; }
    public String getCurrencyCode() { return currencyCode; }
    public void setCurrencyCode(String currencyCode) { this.currencyCode = currencyCode; }
}
