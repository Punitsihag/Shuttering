package com.shuttering.app.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;

/**
 * Fully isolated Supervisor Parcha slip (mirrors Skywinn_Supervisor_Parcha.xlsx).
 * NEVER updates Stock, Daily Godown Stock, Master Sheet, Running Material, or Balance Sheets.
 */
@Entity
@Table(name = "supervisor_parchas")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SupervisorParcha {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private ShutteringCompany company;

    @Column(nullable = false)
    private LocalDate parchaDate;

    /** LOADING or UNLOADING */
    @Column(nullable = false, length = 20)
    @Builder.Default
    private String movementType = "LOADING";

    @Column(length = 200)
    private String partyName;

    @Column(length = 100)
    private String challanNo;

    @Column(length = 150)
    private String driverName;

    @Column(length = 60)
    private String vehicleNo;

    @Column(length = 40)
    private String driverMobile;

    @Column(length = 120)
    private String supervisorName;

    @Column(length = 60)
    private String timeInOut;

    @Column(nullable = false)
    @Builder.Default
    private double totalQuantity = 0;

    @Column(nullable = false)
    @Builder.Default
    private boolean hasDamageOrShort = false;

    /** JSON array of item rows including optional base64 compressed damage/short photo per row */
    @Column(columnDefinition = "TEXT")
    private String itemsJson;

    /** Base64 compressed photo of the vehicle's Kata Parchi (weighbridge slip) */
    @Column(columnDefinition = "TEXT")
    private String kataParchiImageDataUrl;

    @Column(length = 255)
    private String kataParchiImageName;

    @Column(length = 180)
    private String createdByEmail;

    @Column(length = 150)
    private String createdByName;

    private Long createdByUserId;

    @Column(nullable = false)
    @Builder.Default
    private boolean deleted = false;

    private Instant deletedAt;

    @Column(length = 180)
    private String deletedByEmail;

    @Column(length = 150)
    private String deletedByName;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (createdAt == null) createdAt = now;
        updatedAt = now;
        if (parchaDate == null) parchaDate = LocalDate.now();
        if (movementType == null || movementType.isBlank()) movementType = "LOADING";
        movementType = movementType.trim().toUpperCase();
        if (supervisorName != null) supervisorName = supervisorName.trim().toUpperCase();
        if (partyName != null) partyName = partyName.trim().toUpperCase();
        if (vehicleNo != null) vehicleNo = vehicleNo.trim().toUpperCase();
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
        if (movementType != null) movementType = movementType.trim().toUpperCase();
        if (supervisorName != null) supervisorName = supervisorName.trim().toUpperCase();
        if (partyName != null) partyName = partyName.trim().toUpperCase();
        if (vehicleNo != null) vehicleNo = vehicleNo.trim().toUpperCase();
    }
}
