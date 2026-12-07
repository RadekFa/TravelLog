# Backend Travel Logu (Spring Boot) jako kontejner, např. pro Render nebo vlastní server.
# Sestavuje se z kořene repozitáře, protože backend při sestavení bere vlajky pro kvíz z frontendu
# (travel-log/public/flags, viz pom.xml):  docker build -t travel-log-backend .
# Konfigurace jen proměnnými prostředí, viz dokumentace/nasazeni.md.

FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /src/travel-log-backend
# závislosti zvlášť, aby se při změně kódu nestahovaly znovu
COPY travel-log-backend/pom.xml ./
RUN mvn -q -B dependency:go-offline
COPY travel-log/public/flags /src/travel-log/public/flags
COPY travel-log-backend/src ./src
RUN mvn -q -B -Dmaven.test.skip=true package

FROM eclipse-temurin:17-jre
WORKDIR /app
RUN useradd --system --create-home travellog && mkdir -p /app/uploads && chown travellog /app/uploads
COPY --from=build /src/travel-log-backend/target/travel-log-backend-0.0.1-SNAPSHOT.jar app.jar
USER travellog
ENV SPRING_PROFILES_ACTIVE=prod \
    STORAGE_ROOT=/app/uploads \
    JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+UseSerialGC"
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
