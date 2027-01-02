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

    @Column(length = 30)
    @Builder.Default
    private String status = "ACTIVE"; // ACTIVE, INACTIVE, INTERNAL_BRANCH

    @Column(columnDefinition = "TEXT")
    private String workOrdersJson; // JSON array: [{woNo, startDate, expiryDate, tons}]

    private Double totalWorkOrderTons;

    @Column(length = 10)
    @Builder.Default
    private String agreementSigned = "NO"; // YES, NO

    private Double securityAmount;

    @Column(length = 10)
    @Builder.Default
    private String securityCheque = "NO"; // YES, NO

    @Column(length = 20)
    @Builder.Default
    private String securityChequeBlank = "NOT_GIVEN"; // YES (Blank), NO (Filled), NOT_GIVEN (No Cheque)

    @Column(length = 20)
    private String securityChequeExpiryDate; // YYYY-MM-DD

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
        if (gstRegistrationType == null) gstRegistrationType = "REGISTERED";
        if (agreementSigned == null || agreementSigned.isBlank()) agreementSigned = "NO";
        if (securityCheque == null || securityCheque.isBlank()) securityCheque = "NO";
        if (securityChequeBlank == null || securityChequeBlank.isBlank()) {
            securityChequeBlank = "YES".equalsIgnoreCase(securityCheque) ? "NO" : "NOT_GIVEN";
        }
        if (status == null || status.isBlank()) {
            status = Boolean.FALSE.equals(active) ? "INACTIVE" : "ACTIVE";
        } else {
            status = status.trim().toUpperCase();
        }
        active = !"INACTIVE".equals(status);
    }

    @PreUpdate
    void onUpdate() {
        if (agreementSigned == null || agreementSigned.isBlank()) agreementSigned = "NO";
        if (securityCheque == null || securityCheque.isBlank()) securityCheque = "NO";
        if (securityChequeBlank == null || securityChequeBlank.isBlank()) {
            securityChequeBlank = "YES".equalsIgnoreCase(securityCheque) ? "NO" : "NOT_GIVEN";
        }
        if (status == null || status.isBlank()) {
            status = Boolean.FALSE.equals(active) ? "INACTIVE" : "ACTIVE";
        } else {
            status = status.trim().toUpperCase();
        }
        active = !"INACTIVE".equals(status);
    }
}
