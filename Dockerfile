FROM maven:3.9-eclipse-temurin-21-alpine AS builder
WORKDIR /build

COPY pom.xml .
RUN mvn -B dependency:go-offline

COPY src ./src
COPY ui ./ui
RUN mvn -B package -DskipTests && cp target/mockalatte-*.jar /build/app.jar

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

RUN addgroup -S mockalatte && adduser -S mockalatte -G mockalatte \
    && mkdir -p /app/data \
    && chown -R mockalatte:mockalatte /app

COPY --from=builder --chown=mockalatte:mockalatte /build/app.jar /app/app.jar

USER mockalatte
VOLUME /app/data
EXPOSE 9090 9000-9009

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
