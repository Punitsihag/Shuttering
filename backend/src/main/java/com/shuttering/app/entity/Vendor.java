package com.shuttering.app.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "vendors")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Vendor {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private ShutteringCompany company;

    @Column(nullable = false)
    private String name;

    private String gstRegistrationType;
    private String pan;
    private String phone;
    private String gstin;
    private String address;
    private String addressLine2;
    private String place;
    private String pincode;
    private String state;
    private String shipName;
    private String shipAddress;
    private String shipAddressLine2;
    private String shipPlace;
    private String shipPincode;
    private String shipState;
    private String shipGstin;
    private String notes;

    @Builder.Default
    private Boolean active = true;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
        if (active == null) active = true;
    }
}
