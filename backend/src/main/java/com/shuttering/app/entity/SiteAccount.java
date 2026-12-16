package com.shuttering.app.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "site_accounts")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SiteAccount {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private ShutteringCompany company;

    private Integer siteNumber;

    private Long partyId;

    @Column(nullable = false)
    private String partyName;

    @Column(nullable = false)
    private String siteName; // Site/Shipping Address

    private String addressLine2;

    private String gstin;

    private String phone;

    private String address;

    @Column(precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal openingBalance = BigDecimal.ZERO;

    @Builder.Default
    private String rentalType = "Per Pc Only";

    private Long agreementId;
    private String agreementTitle;

    @Builder.Default
    private String accountType = "RENT_OUT"; // RENT_OUT, HIRE_IN

    @Builder.Default
    private boolean recurringBills = true;

    @Builder.Default
    private String gstMode = "NO_GST"; // SGST_CGST, IGST, NO_GST

    @Column(length = 1000)
    private String additionalInfo;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    @Builder.Default
    private SiteStatus status = SiteStatus.CURRENT;

    @Column(nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal balanceDue = BigDecimal.ZERO;

    private Instant lastPaymentAt;
    private Instant lastActivityAt;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        createdAt = now;
        updatedAt = now;
        if (lastActivityAt == null) lastActivityAt = now;
        if (status == null) status = SiteStatus.CURRENT;
        if (openingBalance == null) openingBalance = BigDecimal.ZERO;
        if (balanceDue == null) balanceDue = openingBalance;
        if (rentalType == null) rentalType = "Per Pc Only";
        if (accountType == null) accountType = "RENT_OUT";
        if (gstMode == null) gstMode = "NO_GST";
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }
}
