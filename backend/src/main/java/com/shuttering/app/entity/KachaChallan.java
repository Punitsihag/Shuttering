package com.shuttering.app.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

/**
 * Isolated Kacha Challan record.
 * Intentionally stores snapshot reference fields (no FKs to SiteAccount or InventoryItem)
 * and NEVER updates Godown Stock, Daily Stock Sheet, Master Sheet, or Party Balance Sheet.
 */
@Entity
@Table(name = "kacha_challans")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class KachaChallan {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private ShutteringCompany company;

    private Long siteId;
    private String partyName;
    private String siteName;
    private Long inventoryItemId;

    @Column(nullable = false)
    private String itemName;

    @Column(nullable = false)
    private String challanNumber;

    /** ISSUE or RECEIVE */
    @Column(nullable = false, length = 16)
    private String type;

    @Column(nullable = false)
    private int quantity;

    private Integer excessQuantity;

    @Column(nullable = false, precision = 12, scale = 2)
    @Builder.Default
    private BigDecimal ratePerDay = BigDecimal.ZERO;

    @Column(nullable = false, precision = 12, scale = 2)
    @Builder.Default
    private BigDecimal transportCharge = BigDecimal.ZERO;

    @Column(precision = 12, scale = 2)
    private BigDecimal advanceOrDeposit;

    @Column(precision = 14, scale = 2)
    private BigDecimal estimateValue;

    private Double estimateWeight;

    @Column(length = 32)
    private String hsnCode;

    private String vehicleNo;
    private String transporterName;
    private String driverMobile;
    private String ewayBillNo;
    private String placeOfSupplyName;

    @Column(length = 500)
    private String placeOfSupplyAddress;

    private String placeOfSupplyStateCode;
    private String placeOfSupplyGstin;
    private String timeSlot;

    @Column(length = 1000)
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
        if (ratePerDay == null) ratePerDay = BigDecimal.ZERO;
        if (hsnCode == null || hsnCode.isBlank()) hsnCode = "730890";
        if (itemName != null) itemName = itemName.trim().toUpperCase();
        if (type != null) type = type.trim().toUpperCase();
    }
}
