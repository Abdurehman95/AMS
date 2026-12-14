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
COPY backend/services/asset-service/src services/asset-service/src
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -pl services/asset-service -am -DskipTests package

FROM eclipse-temurin:24-jre
WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system app \
    && useradd --system --gid app --create-home app \
    && mkdir -p /var/lib/asset-erp/documents \
    && chown -R app:app /var/lib/asset-erp

COPY --from=builder --chown=app:app /workspace/services/asset-service/target/asset-service-0.1.0-SNAPSHOT.jar app.jar

USER app:app
EXPOSE 8081

HEALTHCHECK --interval=15s --timeout=5s --start-period=45s --retries=5 \
  CMD curl -fsS http://localhost:8081/actuator/health || exit 1

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
