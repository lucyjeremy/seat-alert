# 서버를 담은 상자(이미지)를 만든다. 자바를 따로 깔지 않아도 어디서나 똑같이 켜진다.

# 1. 자바 개발 도구로 서버를 만든다.
FROM eclipse-temurin:26-jdk AS build
WORKDIR /app
COPY gradlew settings.gradle build.gradle ./
COPY gradle gradle
# 라이브러리를 먼저 받아둔다. 코드만 고쳤을 때 다시 받지 않는다.
RUN ./gradlew dependencies --configuration runtimeClasspath --console=plain -q > /dev/null
COPY src src
RUN ./gradlew bootJar --console=plain -q

# 2. 실행하는 데 필요한 것만 옮겨 담는다. 개발 도구와 코드는 들어가지 않는다.
FROM eclipse-temurin:26-jre
WORKDIR /app
RUN useradd --system --no-create-home seatalert
COPY --from=build /app/build/libs/seat-alert-server-*-SNAPSHOT.jar seat-alert.jar
USER seatalert
EXPOSE 8080
ENTRYPOINT ["java", "-Xmx256m", "-jar", "seat-alert.jar"]
