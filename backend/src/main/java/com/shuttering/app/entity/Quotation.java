package com.shuttering.app.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "quotations")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Quotation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private ShutteringCompany company;

    @Column(nullable = false)
    private String quotationNumber;

    private String partyGstin;

    @Column(nullable = false)
    private String partyName;

    private String partyAddress;

    private String siteName;
    private String phone;

    private LocalDate quotationDate;

    @Column(length = 2000)
    private String quotationMessage;

    @Column(length = 2000)
    private String labelsJson; // JSON array of up to 8 {label, value}

    @Column(length = 8000)
    private String tablesJson; // JSON array of up to 3 tables {configId, tableTypeName, rows}

    @Builder.Default
    private boolean showGrandSum = true;

    @Column(length = 1000)
    private String bankAccountDetails;

    private String upiId;

    @Column(length = 2000)
    private String terms;

    private String itemSummary;
    private int estimatedQty;
    @Column(precision = 12, scale = 2)
    private BigDecimal ratePerDay;
    @Column(precision = 5, scale = 2)
    @Builder.Default
    private BigDecimal gstPercent = new BigDecimal("18.00");
    @Column(precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal estimatedMonthlyTotal = BigDecimal.ZERO;

    private LocalDate validUntil;

    @Column(nullable = false)
    @Builder.Default
    private String status = "SENT";

    @Column(nullable = false)
    @Builder.Default
    private boolean convertedToAgreement = false;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
        if (quotationDate == null) quotationDate = LocalDate.now();
        if (status == null) status = "SENT";
        if (gstPercent == null) gstPercent = new BigDecimal("18.00");
        if (estimatedMonthlyTotal == null) estimatedMonthlyTotal = BigDecimal.ZERO;
    }
}
