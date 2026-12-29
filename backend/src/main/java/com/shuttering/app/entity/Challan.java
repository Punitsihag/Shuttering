package com.shuttering.app.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "challans")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Challan {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private ShutteringCompany company;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "site_id", nullable = false)
    private SiteAccount site;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "inventory_item_id", nullable = false)
    private InventoryItem inventoryItem;

    @Column(nullable = false)
    private String challanNumber;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private ChallanType type;

    @Column(nullable = false)
    private int quantity;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal ratePerDay;

    @Column(nullable = false, precision = 12, scale = 2)
    @Builder.Default
    private BigDecimal transportCharge = BigDecimal.ZERO;

    @Column(nullable = false, precision = 12, scale = 2)
    @Builder.Default
    private BigDecimal damagedCharge = BigDecimal.ZERO;

    private String targetSiteName;
    private String vehicleNo;
    private String transporterName;
    private String driverMobile;
    private String ewayBillNo;
    private String hsnCode;
    private String placeOfSupplyName;
    @Column(length = 500)
    private String placeOfSupplyAddress;
    private String placeOfSupplyStateCode;
    private String placeOfSupplyGstin;
    @Column(precision = 14, scale = 2)
    private BigDecimal estimateValue;
    private Double estimateWeight;
    private String timeSlot;
    private Integer excessQuantity;

    @Column(precision = 12, scale = 2)
    private BigDecimal advanceOrDeposit;

    private String notes;

    @Column(nullable = false)
    private LocalDate challanDate;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
        if (challanDate == null) challanDate = LocalDate.now();
        if (transportCharge == null) transportCharge = BigDecimal.ZERO;
        if (damagedCharge == null) damagedCharge = BigDecimal.ZERO;
    }
}
