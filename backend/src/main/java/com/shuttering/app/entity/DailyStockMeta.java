package com.shuttering.app.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(
        name = "daily_stock_meta",
        uniqueConstraints = @UniqueConstraint(columnNames = {"company_id", "stock_date"})
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DailyStockMeta {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private ShutteringCompany company;

    @Column(name = "stock_date", nullable = false)
    private LocalDate stockDate;

    @Column(nullable = false)
    @Builder.Default
    private int runningMaterialIn = 0;

    @Column(length = 500)
    private String notes;

    @Column(nullable = false)
    private Instant updatedAt;

    @PrePersist
    @PreUpdate
    void onSave() {
        updatedAt = Instant.now();
    }
}
