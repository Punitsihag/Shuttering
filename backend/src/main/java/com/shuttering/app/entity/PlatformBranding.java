package com.shuttering.app.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "platform_branding")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PlatformBranding {

    public static final String DEFAULT_BRAND_NAME = "SKYWINN SCAFFOLDING AND SHUTTERING";
    public static final String DEFAULT_WHATSAPP = "917976757979";
    public static final String DEFAULT_PHONE_DISPLAY = "+91 7976757979";
    public static final String DEFAULT_SUPPORT_EMAIL = "support@skywinnshuttering.com";
    public static final String DEFAULT_GRIEVANCE_EMAIL = "support@skywinnshuttering.com";
    public static final String DEFAULT_ADDRESS = "4th Floor, 648/A, Om Chambers, Binnamangala, Indiranagar, Bengaluru - 560038";
    public static final String DEFAULT_TAGLINE = "Complete scaffolding & shuttering rental billing, inventory, GST & challan management software built for businesses across India.";
    public static final String DEFAULT_PLAY_STORE = "https://play.google.com/store/apps/details?id=com.pad.rental.shuttering.store.shutteringapp";
    public static final String DEFAULT_APP_STORE = "https://apps.apple.com/in/app/shuttering-scaffolding-app/id6605935322";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 250)
    @Builder.Default
    private String brandName = DEFAULT_BRAND_NAME;

    @Column(length = 1200)
    private String logoUrl;

    @Column(length = 500)
    private String logoPublicId;

    @Column(length = 40)
    private String whatsappNumber;

    @Column(length = 60)
    private String phoneDisplay;

    @Column(length = 180)
    private String supportEmail;

    @Column(length = 180)
    private String grievanceEmail;

    @Column(length = 500)
    private String companyAddress;

    @Column(length = 600)
    private String tagline;

    @Column(length = 600)
    private String playStoreUrl;

    @Column(length = 600)
    private String appStoreUrl;

    @Column(length = 4000)
    private String defaultCompanyPermissionsJson;

    @Column(nullable = false)
    private Instant updatedAt;

    @PrePersist
    @PreUpdate
    void onTouch() {
        updatedAt = Instant.now();
        if (brandName == null) brandName = DEFAULT_BRAND_NAME;
        if (whatsappNumber == null) whatsappNumber = DEFAULT_WHATSAPP;
        if (phoneDisplay == null) phoneDisplay = DEFAULT_PHONE_DISPLAY;
        if (supportEmail == null) supportEmail = DEFAULT_SUPPORT_EMAIL;
        if (grievanceEmail == null) grievanceEmail = DEFAULT_GRIEVANCE_EMAIL;
        if (companyAddress == null) companyAddress = DEFAULT_ADDRESS;
        if (tagline == null) tagline = DEFAULT_TAGLINE;
        if (playStoreUrl == null) playStoreUrl = DEFAULT_PLAY_STORE;
        if (appStoreUrl == null) appStoreUrl = DEFAULT_APP_STORE;
    }
}
