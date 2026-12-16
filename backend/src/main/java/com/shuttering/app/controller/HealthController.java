package com.shuttering.app.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.sql.DataSource;
import java.sql.Connection;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequiredArgsConstructor
public class HealthController {

    private final DataSource dataSource;
    private final Environment environment;

    @GetMapping({"/health", "/api/health", "/api/public/health"})
    public ResponseEntity<Map<String, Object>> health() {
        String dbStatus = "DOWN";
        String dbProduct = "UNKNOWN";

        try (Connection conn = dataSource.getConnection()) {
            if (conn.isValid(2)) {
                dbStatus = "UP";
                dbProduct = conn.getMetaData().getDatabaseProductName();
            }
        } catch (Exception ignored) {
            dbStatus = "DOWN";
        }

        boolean healthy = "UP".equals(dbStatus);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("status", healthy ? "UP" : "DOWN");
        body.put("service", "shutteringapp-backend");
        body.put("database", dbStatus);
        body.put("dbProduct", dbProduct);
        body.put("activeProfiles", environment.getActiveProfiles());
        body.put("timestamp", Instant.now().toString());

        return ResponseEntity
                .status(healthy ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE)
                .body(body);
    }
}
