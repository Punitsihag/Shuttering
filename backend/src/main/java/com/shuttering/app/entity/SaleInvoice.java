package com.shuttering.app.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "sale_invoices")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SaleInvoice {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private ShutteringCompany company;

    @Column(nullable = false)
    private String invoiceNumber;

    @Column(nullable = false)
    private String partyName;

    private String customerGstin;
    private String address1;
    private String address2;
    private String place;
    private String state;
    private String pincode;
    private String gstType; // NO GST, SGST + CGST, IGST

    @Column(precision = 12, scale = 2)
    private BigDecimal discountAmount;

    @Column(length = 4000)
    private String itemsJson;

    @Column(nullable = false)
    private String itemName;

    @Column(nullable = false)
    private int quantity;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal unitPrice;

    @Column(nullable = false, precision = 5, scale = 2)
    @Builder.Default
    private BigDecimal gstPercent = new BigDecimal("18.00");

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal totalAmount;

    @Column(nullable = false)
    private LocalDate saleDate;

    @Column(nullable = false)
    @Builder.Default
    private String status = "UNPAID"; // UNPAID, PAID

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
        if (saleDate == null) saleDate = LocalDate.now();
        if (gstPercent == null) gstPercent = new BigDecimal("18.00");
        if (status == null) status = "UNPAID";
        if (itemName != null) itemName = itemName.trim().toUpperCase(java.util.Locale.ROOT);
    }

    @PreUpdate
    void onUpdate() {
        if (itemName != null) itemName = itemName.trim().toUpperCase(java.util.Locale.ROOT);
    }
}
