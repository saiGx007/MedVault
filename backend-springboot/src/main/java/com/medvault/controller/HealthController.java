package com.medvault.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/health")
public class HealthController {

    @Value("${firebase.project-id}")
    private String projectId;

    @Value("${firebase.database-id}")
    private String databaseId;

    @GetMapping
    public Map<String, Object> health() {
        return Map.of(
                "status", "UP",
                "runtime", "Java Spring Boot 3.3",
                "database", "Cloud Firestore",
                "projectId", projectId,
                "databaseId", databaseId
        );
    }
}
