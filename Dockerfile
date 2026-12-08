# RMS — một image chạy cả backend lẫn frontend (cùng địa chỉ, nên /api và /ws không cần CORS hay proxy).
# Build:  docker build -t rms .
# Chạy:   docker run -p 8080:8080 --env-file .env rms

# 1) Build frontend (Vite) → frontend/dist
FROM node:22-alpine AS web
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# 2) Build backend (Spring Boot). Frontend đã build được chép vào classpath:/static để Spring phục vụ.
FROM maven:3.9-eclipse-temurin-21 AS api
WORKDIR /app/backend
COPY backend/pom.xml ./
COPY backend/src ./src
COPY --from=web /app/frontend/dist ./src/main/resources/static
RUN mvn -q -B -DskipTests package && cp target/rms-backend-*.jar /app/app.jar

# 3) Image chạy: chỉ JRE + file jar, chạy bằng user thường
FROM eclipse-temurin:21-jre
WORKDIR /app
RUN useradd --system --uid 10001 rms && mkdir -p /app/uploads/menu && chown -R rms /app/uploads
COPY --from=api /app/app.jar /app/app.jar
USER rms
# Gói miễn phí có ít RAM: giới hạn heap theo bộ nhớ container, GC gọn cho một CPU.
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=70 -XX:+UseSerialGC -Xss512k" \
    RMS_MENU_DIR=/app/uploads/menu
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
