FROM eclipse-temurin:24-jdk AS builder
WORKDIR /workspace

COPY backend/mvnw backend/pom.xml ./
COPY backend/.mvn .mvn
COPY backend/common-lib/pom.xml common-lib/pom.xml
COPY backend/discovery-server/pom.xml discovery-server/pom.xml
COPY backend/api-gateway/pom.xml api-gateway/pom.xml
COPY backend/services/asset-service/pom.xml services/asset-service/pom.xml
COPY backend/services/maintenance-service/pom.xml services/maintenance-service/pom.xml
COPY backend/services/reporting-service/pom.xml services/reporting-service/pom.xml

RUN sed -i 's/\r$//' mvnw .mvn/wrapper/maven-wrapper.properties && chmod +x mvnw

COPY backend/common-lib/src common-lib/src
COPY backend/api-gateway/src api-gateway/src
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -pl api-gateway -am -DskipTests package

FROM eclipse-temurin:24-jre
WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system app \
    && useradd --system --gid app --create-home app

COPY --from=builder --chown=app:app /workspace/api-gateway/target/api-gateway-0.1.0-SNAPSHOT.jar app.jar

USER app:app
EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=5s --start-period=40s --retries=5 \
  CMD curl -fsS http://localhost:8080/actuator/health || exit 1

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
