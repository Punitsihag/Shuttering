package com.shuttering.app.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

@Entity
@Table(name = "company_settings")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CompanySettings {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false, unique = true)
    private ShutteringCompany company;

    // Business Profile
    @Column(length = 16000)
    private String logoDataUrl;
    @Column(length = 500)
    private String logoPublicId;
    @Column(length = 16000)
    private String signatureDataUrl;
    @Column(length = 500)
    private String signaturePublicId;
    private Boolean addSignatureOnPdf;
    private String orgRegNo;
    private String officeAddress1;
    private String officeAddress2;
    private String officePlace;
    private String officePincode;
    private String officeState;
    private String godownAddress1;
    private String godownAddress2;
    private String godownPlace;
    private String godownPincode;
    private String godownState;

    @Builder.Default
    private String hsnCode = "730890";
    @Builder.Default
    private String sacCode = "995457";
    private Boolean applySacOnRental;
    private String panNumber;
    private String ewayUsername;
    private String ewayPassword;
    private String einvoiceUsername;
    private String einvoicePassword;
    private String gmailEmail;
    private String gmailAppPassword;

    // Invoice & Challan Settings
    @Builder.Default
    private String challanPrefix = "IH-";
    @Builder.Default
    private String receivingPrefix = "RH-";
    private Integer challanDigits;
    private String challanFormat;
    @Column(length = 1000)
    private String challanTerms;
    @Column(length = 1000)
    private String agreementTerms;
    @Column(precision = 10, scale = 2)
    private BigDecimal ironRatePerKg;
    @Column(length = 1000)
    private String quotationTerms;
    private String pdfFont;
    private String pdfFontSize;

    @Builder.Default
    private String invoicePrefix = "INV";
    private Integer invoiceDigits;
    @Column(precision = 5, scale = 2)
    private BigDecimal sgstRate;
    @Column(precision = 5, scale = 2)
    private BigDecimal cgstRate;
    @Column(precision = 5, scale = 2)
    @Builder.Default
    private BigDecimal defaultGstPercent = new BigDecimal("18.00");
    private String bankName;
    private String accountNumber;
    private String ifscCode;
    @Column(length = 1000)
    private String bankDetailsGst;
    @Column(length = 1000)
    private String bankDetailsNonGst;
    private String upiId;
    private String upiIdNonGst;
    private String invoiceTitle;
    @Column(length = 1000)
    @Builder.Default
    private String invoiceTerms = "1. Rental charges apply daily until material return.\n2. Lost or damaged material will be charged at replacement cost.";

    private String saleInvoicePrefix;
    private Integer saleInvoiceDigits;
    @Column(length = 1000)
    private String saleInvoiceTerms;

    // Software Settings (10 toggles + Language + Backup email)
    @Builder.Default
    private boolean enableGst = true;
    @Builder.Default
    private boolean enableEwayBill = true;
    @Builder.Default
    private boolean enableSiteTransfer = true;
    @Builder.Default
    private boolean enableExcessQty = true;
    @Builder.Default
    private boolean enableLossCharges = true;
    private Boolean enableRecurringBills;
    private Boolean enableNewBillFormat;
    private Boolean enableMixBilling;
    private Boolean enableThermalPrinter;
    private Boolean enableOneDayDiscount;
    private Boolean enableOtherStore;
    private Boolean enableMinimumDays;
    private Boolean enable30DaysMonth;
    private Boolean enableCompletedMonthlyCycles;
    private Boolean enableAdvanceInvoicing;
    private String pdfLanguage;
    private String backupEmail;

    @Builder.Default
    private String financialYear = "2026-2027";

    // Live GSTIN Verification API Settings (configured via Software Settings; key is never returned to client)
    private String gstApiProvider; // GSTINAPI | APPYFLOW | GSTINCHECK | CUSTOM
    @Column(length = 500)
    private String gstApiKey;
    @Column(length = 500)
    private String gstApiUrl;
}
