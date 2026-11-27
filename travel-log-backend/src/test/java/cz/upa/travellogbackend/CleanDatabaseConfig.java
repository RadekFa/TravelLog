package cz.upa.travellogbackend;

import org.springframework.boot.flyway.autoconfigure.FlywayMigrationStrategy;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;

/*
testovací databáze se při startu kontextu vyčistí a znovu vytvoří migracemi,
každý běh testů tak začíná se stejným schématem a referenčními daty (státy, úspěchy)
*/
@TestConfiguration
public class CleanDatabaseConfig {

    @Bean
    FlywayMigrationStrategy cleanMigrateStrategy() {
        return flyway -> {
            flyway.clean();
            flyway.migrate();
        };
    }
}
