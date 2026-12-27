package com.shuttering.app.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(
        name = "audit_logs",
        indexes = {
                @Index(name = "idx_audit_company_created", columnList = "company_id, created_at"),
                @Index(name = "idx_audit_created", columnList = "created_at")
        }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AuditLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "company_id")
    private Long companyId;

    @Column(length = 200)
    private String companyName;

    @Column(nullable = false, length = 180)
    private String actorEmail;

    @Column(nullable = false, length = 40)
    private String actorRole;

    @Column(nullable = false, length = 80)
    private String action;

    @Column(nullable = false, length = 40)
    private String category;

    @Column(nullable = false, length = 20)
    private String status; // SUCCESS | DENIED | FAILED

    @Column(nullable = false, length = 1000)
    private String summary;

    @Column(length = 80)
    private String ipAddress;

    @Column(length = 12)
    private String httpMethod;

    @Column(length = 250)
    private String requestPath;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }
}
