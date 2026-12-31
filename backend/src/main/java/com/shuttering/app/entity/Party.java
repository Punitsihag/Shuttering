package com.shuttering.app.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "parties")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Party {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private ShutteringCompany company;

    private Integer partyCode;

    @Builder.Default
    private String gstRegistrationType = "REGISTERED"; // REGISTERED, UNREGISTERED

    private String gstin;
    private String pan;

    @Column(nullable = false)
    private String name;

    private String billingAddress;
    private String billingAddressLine2;
    private String place;
    private String pincode;
    private String state;
    private String phone;
    private String email;
    private String address;
    private String city;
    private String notes;

    @Builder.Default
    private Boolean active = true;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
        if (gstRegistrationType == null) gstRegistrationType = "REGISTERED";
        if (active == null) active = true;
    }
}
