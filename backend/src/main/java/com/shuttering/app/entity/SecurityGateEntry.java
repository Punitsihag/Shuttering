package com.shuttering.app.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;

/**
 * Fully isolated Godown Security Gate Register entry (mirrors Skywinn_Security_Gate_Register.xlsx).
 * NEVER updates Stock, Daily Godown Stock, Master Sheet, Challans, or Balance Sheets.
 */
@Entity
@Table(name = "security_gate_entries")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SecurityGateEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private ShutteringCompany company;

    @Column(nullable = false)
    private LocalDate entryDate;

    @Column(length = 200)
    private String partyName;

    /** LOADING or UNLOADING */
    @Column(nullable = false, length = 20)
    @Builder.Default
    private String movementType = "LOADING";

    @Column(length = 60)
    private String vehicleNo;

    @Column(length = 150)
    private String driverName;

    @Column(length = 40)
    private String mobileNo;

    @Column(length = 40)
    private String timeIn;

    /** Base64 compressed vehicle photo on entry (IN) */
    @Column(columnDefinition = "TEXT")
    private String vehicleImageInDataUrl;

    @Column(length = 255)
    private String vehicleImageInName;

    @Column(length = 40)
    private String timeOut;

    /** Base64 compressed vehicle photo on exit (OUT) */
    @Column(columnDefinition = "TEXT")
    private String vehicleImageOutDataUrl;

    @Column(length = 255)
    private String vehicleImageOutName;

    /** Auto-computed: OUT if timeOut is filled, else INSIDE GODOWN */
    @Column(length = 30)
    @Builder.Default
    private String status = "INSIDE GODOWN";

    @Column(length = 180)
    private String createdByEmail;

    @Column(length = 150)
    private String createdByName;

    private Long createdByUserId;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
        if (this.entryDate == null) this.entryDate = LocalDate.now();
        if (this.movementType == null || this.movementType.isBlank()) this.movementType = "LOADING";
        this.status = computeStatus();
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
        this.status = computeStatus();
    }

    public String computeStatus() {
        boolean hasPartyOrVehicle = (partyName != null && !partyName.isBlank())
                || (vehicleNo != null && !vehicleNo.isBlank());
        if (!hasPartyOrVehicle) return "";
        return (timeOut != null && !timeOut.isBlank()) ? "OUT" : "INSIDE GODOWN";
    }
}
