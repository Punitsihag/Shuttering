package com.shuttering.app.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "payment_records")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PaymentRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private ShutteringCompany company;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "site_id", nullable = false)
    private SiteAccount site;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "invoice_id")
    private RentalInvoice invoice;

    @Column(nullable = false)
    private String receiptNumber;

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal amount;

    @Column(nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal tdsAmount = BigDecimal.ZERO;

    @Column(nullable = false)
    @Builder.Default
    private String paymentMode = "UPI"; // CASH, UPI, NEFT_RTGS, CHEQUE

    private String paymentType; // Received, Refunded, Receive + TDS
    private String tdsSection;
    private String referenceNo;
    private String notes;

    @Column(nullable = false)
    private LocalDate paymentDate;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
        if (paymentDate == null) paymentDate = LocalDate.now();
        if (tdsAmount == null) tdsAmount = BigDecimal.ZERO;
        if (paymentMode == null) paymentMode = "UPI";
    }
}
