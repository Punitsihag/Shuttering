package com.shuttering.app.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

@Entity
@Table(name = "inventory_items")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InventoryItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private ShutteringCompany company;

    @Column(nullable = false)
    private String itemName;

    private String itemSize;

    @Column(nullable = false)
    private String category;

    @Column(nullable = false)
    private int availableQty;

    @Column(nullable = false)
    private int issuedQty;

    @Column(nullable = false)
    private int lostQty;

    @Column(nullable = false)
    @Builder.Default
    private int hiredQty = 0;

    @Column(nullable = false)
    @Builder.Default
    private int scrappedQty = 0;

    private Integer soldQty;
    private Boolean runningLengthMode;
    private Double lengthMtr;
    private String description;

    @Column(nullable = false)
    private double unitWeightKg;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal dailyRate;

    @Column(nullable = false, precision = 12, scale = 2)
    @Builder.Default
    private BigDecimal unitValue = BigDecimal.ZERO;

    @Column(name = "is_repair")
    @Builder.Default
    private Boolean isRepair = false;

    @Column(name = "sort_order")
    @Builder.Default
    private Integer sortOrder = 0;

    @PrePersist
    @PreUpdate
    void normalizeUppercase() {
        if (itemName != null) {
            itemName = itemName.trim().toUpperCase(java.util.Locale.ROOT);
        }
        if (itemSize != null) {
            itemSize = itemSize.trim().toUpperCase(java.util.Locale.ROOT);
        }
    }
}
