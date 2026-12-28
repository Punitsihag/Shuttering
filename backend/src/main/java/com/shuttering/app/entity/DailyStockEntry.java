package com.shuttering.app.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(
        name = "daily_stock_entries",
        uniqueConstraints = @UniqueConstraint(columnNames = {"company_id", "stock_date", "inventory_item_id"})
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DailyStockEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private ShutteringCompany company;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "inventory_item_id", nullable = false)
    private InventoryItem inventoryItem;

    @Column(name = "stock_date", nullable = false)
    private LocalDate stockDate;

    @Column(nullable = false)
    @Builder.Default
    private int openingQty = 0;

    @Column(nullable = false)
    @Builder.Default
    private int receivedQty = 0;

    @Column(nullable = false)
    @Builder.Default
    private int productionQty = 0;

    @Column(nullable = false)
    @Builder.Default
    private int issuedQty = 0;

    @Column(nullable = false)
    @Builder.Default
    private int closingQty = 0;

    @Column(length = 500)
    private String notes;

    private String updatedBy;

    @Column(nullable = false)
    private Instant updatedAt;

    @PrePersist
    @PreUpdate
    void onSave() {
        closingQty = openingQty + receivedQty + productionQty - issuedQty;
        updatedAt = Instant.now();
    }
}
