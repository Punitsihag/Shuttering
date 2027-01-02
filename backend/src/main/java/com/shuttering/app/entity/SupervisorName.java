package com.shuttering.app.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

/**
 * Isolated list of supervisor names for the Supervisor Parcha tab.
 * Seeded automatically with OM PARKASH, VIPIN, VIJAY, and DEEPAK.
 */
@Entity
@Table(name = "supervisor_names")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SupervisorName {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private ShutteringCompany company;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
        if (name != null) name = name.trim().toUpperCase();
    }
}
