package com.shuttering.app.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "master_sheet_entries", indexes = {
        @Index(name = "idx_master_company_month", columnList = "company_id,sheet_month"),
        @Index(name = "idx_master_company_month_section", columnList = "company_id,sheet_month,section")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MasterSheetEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private ShutteringCompany company;

    @Column(name = "sheet_month", nullable = false, length = 20)
    private String sheetMonth; // e.g. "2026-11"

    @Column(nullable = false, length = 40)
    private String section; // ISSUE_MASTER | RETURN_MASTER | ONE_SIDED | PURCHASE | RENTAL_MATERIAL | PRODUCTION_REPORT | LOADING_UNLOADING

    @Column(nullable = false)
    @Builder.Default
    private Integer sortOrder = 0;

    private LocalDate entryDate;

    @Column(length = 250)
    private String partyName;

    @Column(length = 120)
    private String challanNumber;

    @Builder.Default
    private Double kantaParchiWeight = 0.0;

    @Column(length = 250)
    private String extraRef; // Return to Vendor / Order For / Rental For

    @Column(length = 160)
    private String tptName;

    @Column(length = 120)
    private String builtyNumber;

    @Column(length = 60)
    private String paymentStatus;

    @Column(length = 80)
    private String paymentMethod;

    @Column(length = 80)
    private String vehicleNumber;

    @Column(length = 120)
    private String driverName;

    @Column(length = 60)
    private String driverNumber;

    @Column(length = 500)
    private String remarks;

    @Column(precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal actualAmount = BigDecimal.ZERO;

    @Column(precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal haulting = BigDecimal.ZERO;

    @Column(precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal cartageFromParty = BigDecimal.ZERO;

    @Column(precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal cartageFromSkywinn = BigDecimal.ZERO;

    // Production & Loading/Unloading columns
    @Column(length = 200)
    private String material;

    @Builder.Default
    private Double qty = 0.0;

    @Column(length = 40)
    private String unit;

    @Builder.Default
    private Double wtPerPcs = 0.0;

    @Builder.Default
    private Double loadingCount = 0.0;

    @Builder.Default
    private Double unloadingCount = 0.0;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
        if (sortOrder == null) sortOrder = 0;
        if (kantaParchiWeight == null) kantaParchiWeight = 0.0;
        if (actualAmount == null) actualAmount = BigDecimal.ZERO;
        if (haulting == null) haulting = BigDecimal.ZERO;
        if (cartageFromParty == null) cartageFromParty = BigDecimal.ZERO;
        if (cartageFromSkywinn == null) cartageFromSkywinn = BigDecimal.ZERO;
        if (qty == null) qty = 0.0;
        if (wtPerPcs == null) wtPerPcs = 0.0;
        if (loadingCount == null) loadingCount = 0.0;
        if (unloadingCount == null) unloadingCount = 0.0;
        if (material != null) material = material.trim().toUpperCase(java.util.Locale.ROOT);
    }

    @PreUpdate
    void onUpdate() {
        if (material != null) material = material.trim().toUpperCase(java.util.Locale.ROOT);
    }
}
