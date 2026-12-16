package com.shuttering.app.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "rental_invoices")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RentalInvoice {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private ShutteringCompany company;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "site_id", nullable = false)
    private SiteAccount site;

    @Column(nullable = false)
    private String invoiceNumber;

    @Column(nullable = false)
    private LocalDate billingFrom;

    @Column(nullable = false)
    private LocalDate billingTo;

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal baseAmount;

    @Column(precision = 14, scale = 2)
    private BigDecimal discountAmount;

    private String billDurationMode; // COMPLETE or DATE_RANGE

    @Column(nullable = false, precision = 5, scale = 2)
    @Builder.Default
    private BigDecimal gstPercent = new BigDecimal("18.00");

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal totalAmount;

    @Column(nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal paidAmount = BigDecimal.ZERO;

    @Column(nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal tdsAmount = BigDecimal.ZERO;

    @Column(nullable = false)
    @Builder.Default
    private String status = "UNPAID";

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
        if (paidAmount == null) paidAmount = BigDecimal.ZERO;
        if (tdsAmount == null) tdsAmount = BigDecimal.ZERO;
        if (gstPercent == null) gstPercent = new BigDecimal("18.00");
        if (status == null) status = "UNPAID";
    }
}
