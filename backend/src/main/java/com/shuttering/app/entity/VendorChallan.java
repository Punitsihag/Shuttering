package com.shuttering.app.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "vendor_challans", indexes = {
        @Index(name = "idx_vchallan_company", columnList = "company_id"),
        @Index(name = "idx_vchallan_company_type", columnList = "company_id,challan_type")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VendorChallan {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private ShutteringCompany company;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "vendor_id")
    private Vendor vendor;

    @Column(nullable = false, length = 200)
    private String vendorName;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "inventory_item_id", nullable = false)
    private InventoryItem inventoryItem;

    @Column(name = "challan_type", nullable = false, length = 30)
    private String challanType; // PURCHASE | RENTAL_IN | RETURN_VENDOR

    @Column(nullable = false, length = 80)
    private String challanNumber;

    @Column(nullable = false)
    private int quantity;

    @Column(precision = 12, scale = 2)
    @Builder.Default
    private BigDecimal ratePerUnit = BigDecimal.ZERO;

    @Column(precision = 12, scale = 2)
    @Builder.Default
    private BigDecimal transportCharge = BigDecimal.ZERO;

    @Column(precision = 14, scale = 2)
    private BigDecimal estimateValue;

    private Double estimateWeight;
    private String hsnCode;
    private String vehicleNo;
    private String transporterName;
    private String driverMobile;
    private String ewayBillNo;
    private String returnSourceType; // For RETURN_VENDOR: PURCHASE | RENTAL_IN
    private String billToName;
    private String billToAddress;
    private String billToStateCode;
    private String billToGstin;
    private String placeOfSupplyName;
    private String placeOfSupplyAddress;
    private String placeOfSupplyStateCode;
    private String placeOfSupplyGstin;
    private String notes;

    @Column(nullable = false)
    private LocalDate challanDate;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
        if (challanDate == null) challanDate = LocalDate.now();
        if (ratePerUnit == null) ratePerUnit = BigDecimal.ZERO;
        if (transportCharge == null) transportCharge = BigDecimal.ZERO;
        if (hsnCode == null || hsnCode.isBlank()) hsnCode = "730890";
    }
}
