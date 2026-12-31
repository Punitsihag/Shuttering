package com.shuttering.app.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(
        name = "vehicle_drivers",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_vehicle_driver_company_key", columnNames = {"company_id", "vehicle_key"})
        },
        indexes = {
                @Index(name = "idx_vehicle_driver_company", columnList = "company_id")
        }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VehicleDriver {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private ShutteringCompany company;

    @Column(name = "vehicle_key", nullable = false, length = 40)
    private String vehicleKey;

    @Column(name = "vehicle_no", nullable = false, length = 60)
    private String vehicleNo;

    @Column(name = "driver_name", length = 150)
    private String driverName;

    @Column(name = "driver_mobile", length = 40)
    private String driverMobile;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    @PreUpdate
    void touch() {
        if (updatedAt == null) {
            updatedAt = Instant.now();
        }
    }
}
