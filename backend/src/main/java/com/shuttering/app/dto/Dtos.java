package com.shuttering.app.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public final class Dtos {

    private Dtos() {}

    public record LoginRequest(String email, String password) {}

    public record CompanySignupRequest(
            String companyName,
            String ownerName,
            String email,
            String phone,
            String gstin,
            String address,
            String city,
            String state,
            String password
    ) {}

    public record ChangePasswordRequest(
            String currentPassword,
            String newPassword,
            String confirmPassword
    ) {}

    public record UserProfileDto(
            Long id,
            String email,
            String fullName,
            String phone,
            String role,
            Long companyId,
            String companyName,
            String gstin,
            String address,
            String city,
            String state,
            String planType,
            String companyStatus,
            Map<String, Boolean> allowedTasks,
            boolean isStaffAccount,
            String staffPermissionRole,
            String assignedSupervisorName
    ) {}

    public record AuthResponse(String token, UserProfileDto user) {}

    public record TaskDefinitionDto(String key, String label, String group, String description) {}

    public record PublicBrandingDto(
            String brandName,
            String logoUrl,
            String whatsappNumber,
            String phoneDisplay,
            String supportEmail,
            String grievanceEmail,
            String companyAddress,
            String tagline,
            String playStoreUrl,
            String appStoreUrl
    ) {}

    public record BrandingDto(
            String brandName,
            String logoUrl,
            String logoPublicId,
            String whatsappNumber,
            String phoneDisplay,
            String supportEmail,
            String grievanceEmail,
            String companyAddress,
            String tagline,
            String playStoreUrl,
            String appStoreUrl,
            Map<String, Boolean> defaultCompanyPermissions,
            Instant updatedAt
    ) {}

    public record UpdateBrandingRequest(
            String brandName,
            Boolean resetBrandName,
            Boolean removeLogo,
            String whatsappNumber,
            String phoneDisplay,
            String supportEmail,
            String grievanceEmail,
            String companyAddress,
            String tagline,
            String playStoreUrl,
            String appStoreUrl,
            Map<String, Boolean> defaultCompanyPermissions
    ) {}

    public record UpdateCompanyPermissionsRequest(Map<String, Boolean> permissions) {}

    public record CompanySummaryDto(
            Long id,
            String companyName,
            String ownerName,
            String email,
            String phone,
            String gstin,
            String city,
            String state,
            String status,
            String planType,
            long siteCount,
            long inventoryCount,
            long invoiceCount,
            Map<String, Boolean> permissions,
            Instant createdAt
    ) {}

    public record AuditLogDto(
            Long id,
            Long companyId,
            String companyName,
            String actorEmail,
            String actorRole,
            String action,
            String category,
            String status,
            String summary,
            String ipAddress,
            String httpMethod,
            String requestPath,
            Instant createdAt
    ) {}

    public record CompanyDetailDto(
            CompanySummaryDto company,
            String address,
            String logoUrl,
            long partyCount,
            long vendorCount,
            long challanCount,
            long paymentCount,
            long saleInvoiceCount,
            long staffCount,
            int totalGodownStockQty,
            int totalIssuedQty,
            int totalLostQty,
            BigDecimal totalBilled,
            BigDecimal totalCollected,
            BigDecimal totalPendingDue,
            List<SiteDto> sites,
            List<InventoryDto> inventory,
            List<PartyDto> parties,
            List<VendorDto> vendors,
            List<ChallanDto> challans,
            List<InvoiceDto> invoices,
            List<PaymentDto> payments,
            List<SaleInvoiceDto> saleInvoices,
            List<StaffUserDto> staffUsers,
            List<AuditLogDto> auditLogs
    ) {}

    public record AdminStatsDto(
            long totalCompanies,
            long activeCompanies,
            long suspendedCompanies,
            long totalSites,
            long totalInventoryItems,
            long totalChallans,
            long totalInvoices
    ) {}

    public record UpdateCompanyStatusRequest(String status) {}
    public record UpdateCompanyPlanRequest(String planType) {}

    public record UpdateCompanyProfileRequest(
            String companyName,
            String ownerName,
            String phone,
            String gstin,
            String address,
            String city,
            String state
    ) {}

    // Parties
    public record PartyRequest(
            String gstRegistrationType,
            String gstin,
            String pan,
            String name,
            String billingAddress,
            String billingAddressLine2,
            String place,
            String pincode,
            String state,
            String phone,
            String email,
            String address,
            String city,
            String notes,
            Boolean active,
            String status,
            String workOrdersJson,
            Double totalWorkOrderTons,
            String agreementSigned,
            Double securityAmount,
            String securityCheque,
            String securityChequeBlank,
            String securityChequeExpiryDate
    ) {}
    public record PartyDto(
            Long id,
            Integer partyCode,
            String gstRegistrationType,
            String gstin,
            String pan,
            String name,
            String billingAddress,
            String billingAddressLine2,
            String place,
            String pincode,
            String state,
            String phone,
            String email,
            String address,
            String city,
            String notes,
            Instant createdAt,
            Boolean active,
            String status,
            String workOrdersJson,
            Double totalWorkOrderTons,
            String agreementSigned,
            Double securityAmount,
            String securityCheque,
            String securityChequeBlank,
            String securityChequeExpiryDate
    ) {}

    // Vendors
    public record VendorRequest(
            String gstRegistrationType,
            String gstin,
            String pan,
            String name,
            String address,
            String addressLine2,
            String place,
            String pincode,
            String state,
            String phone,
            String notes,
            String shipName,
            String shipAddress,
            String shipAddressLine2,
            String shipPlace,
            String shipPincode,
            String shipState,
            String shipGstin,
            Boolean active
    ) {}
    public record VendorDto(
            Long id,
            String gstRegistrationType,
            String gstin,
            String pan,
            String name,
            String address,
            String addressLine2,
            String place,
            String pincode,
            String state,
            String phone,
            String notes,
            Instant createdAt,
            String shipName,
            String shipAddress,
            String shipAddressLine2,
            String shipPlace,
            String shipPincode,
            String shipState,
            String shipGstin,
            Boolean active
    ) {}

    public record ActiveStatusRequest(Boolean active, String status) {}

    // Quotation Table Configurations
    public record QuotationTableConfigRequest(String tableTypeName, int columnCount, String columnsJson) {}
    public record QuotationTableConfigDto(Long id, String tableTypeName, int columnCount, String columnsJson, Instant createdAt) {}

    // Quotations & Agreements
    public record QuotationRequest(
            String partyGstin,
            String partyName,
            String partyAddress,
            String siteName,
            String phone,
            LocalDate quotationDate,
            String quotationMessage,
            String labelsJson,
            String tablesJson,
            Boolean showGrandSum,
            String bankAccountDetails,
            String upiId,
            String terms,
            String itemSummary,
            Integer estimatedQty,
            BigDecimal ratePerDay,
            BigDecimal gstPercent,
            BigDecimal estimatedMonthlyTotal,
            LocalDate validUntil
    ) {}
    public record QuotationDto(
            Long id,
            String quotationNumber,
            String partyGstin,
            String partyName,
            String partyAddress,
            String siteName,
            String phone,
            LocalDate quotationDate,
            String quotationMessage,
            String labelsJson,
            String tablesJson,
            boolean showGrandSum,
            String bankAccountDetails,
            String upiId,
            String terms,
            String itemSummary,
            int estimatedQty,
            BigDecimal ratePerDay,
            BigDecimal gstPercent,
            BigDecimal estimatedMonthlyTotal,
            LocalDate validUntil,
            String status,
            boolean convertedToAgreement,
            Instant createdAt
    ) {}
    public record AgreementRequest(Long partyId, String partyName, String title, String siteName, String rateSummary, String terms, LocalDate startDate) {}
    public record AgreementDto(Long id, String agreementNumber, String title, Long partyId, String partyName, String siteName, String rateSummary, String terms, LocalDate startDate, String status, Instant createdAt, Instant updatedAt) {}

    // Sites
    public record SiteRequest(
            Long partyId,
            String partyName,
            String siteName,
            String addressLine2,
            BigDecimal openingBalance,
            String rentalType,
            Long agreementId,
            String agreementTitle,
            String accountType,
            Boolean recurringBills,
            String gstMode,
            String gstin,
            String phone,
            String address,
            String additionalInfo
    ) {}
    public record SiteStatusRequest(String status) {}
    public record SiteDto(
            Long id,
            Integer siteNumber,
            Long partyId,
            String partyName,
            String siteName,
            String addressLine2,
            BigDecimal openingBalance,
            String gstin,
            String phone,
            String address,
            String rentalType,
            Long agreementId,
            String agreementTitle,
            String accountType,
            boolean recurringBills,
            String gstMode,
            String additionalInfo,
            String status,
            BigDecimal balanceDue,
            int pendingQty,
            double pendingWeightKg,
            Instant lastPaymentAt,
            Instant lastActivityAt,
            Instant updatedAt
    ) {}

    // Item Categories, Inventory & Stock Transactions
    public record ItemCategoryRequest(String name, Boolean oneDayDiscount, Boolean isPlate) {}
    public record ItemCategoryDto(Long id, String name, boolean oneDayDiscount, boolean isPlate, Instant createdAt) {}

    public record InventoryRequest(
            String itemName,
            String itemSize,
            String category,
            Integer availableQty,
            Double unitWeightKg,
            BigDecimal dailyRate,
            BigDecimal unitValue,
            Boolean runningLengthMode,
            Double lengthMtr,
            String description
    ) {}
    public record InventoryBatchRequest(String category, List<InventoryRequest> items) {}
    public record InventoryDto(
            Long id,
            String itemName,
            String itemSize,
            String category,
            int availableQty,
            int issuedQty,
            int lostQty,
            int hiredQty,
            int scrappedQty,
            int soldQty,
            double unitWeightKg,
            BigDecimal dailyRate,
            BigDecimal unitValue,
            boolean runningLengthMode,
            Double lengthMtr,
            String description
    ) {}

    public record StockTransactionRequest(Long inventoryItemId, Long vendorId, String type, Integer quantity, BigDecimal unitRate, String billNo, String notes, LocalDate transactionDate) {}
    public record StockTxLineRequest(Long inventoryItemId, Integer quantity) {}
    public record StockTransactionBatchRequest(Long vendorId, String type, LocalDate transactionDate, Instant transactionDateTime, String invoiceNo, BigDecimal invoiceValue, String notes, List<StockTxLineRequest> items) {}
    public record StockTransactionDto(Long id, Long inventoryItemId, String itemName, Long vendorId, String vendorName, String type, int quantity, BigDecimal unitRate, BigDecimal totalAmount, String billNo, String notes, LocalDate transactionDate, Instant transactionDateTime, Instant createdAt) {}

    public record ItemHistoryRowDto(String id, String sourceType, String label, String dateTime, int outQty, int inQty, int lostQty, Long rawId) {}
    public record ItemHistoryResponseDto(InventoryDto item, List<ItemHistoryRowDto> rows, long lostCount, long purchaseCount, long scrapCount) {}

    // Challans & Site Transfers
    public record SitePendingItemSummaryDto(Long inventoryItemId, String itemName, String category, int pendingQty, BigDecimal dailyRate, double unitWeightKg) {}
    public record ChallanLineRequest(Long inventoryItemId, Integer quantity, Integer excessQuantity, BigDecimal ratePerDay, BigDecimal totalCost) {}
    public record ChallanBatchRequest(Long siteId, String type, String challanNumber, List<ChallanLineRequest> items, BigDecimal advanceOrDeposit, String vehicleNo, String transporterName, String driverMobile, String ewayBillNo, String hsnCode, BigDecimal transportCharge, BigDecimal estimateValue, Double estimateWeight, String timeSlot, LocalDate challanDate, String notes, String placeOfSupplyName, String placeOfSupplyAddress, String placeOfSupplyStateCode, String placeOfSupplyGstin) {}
    public record ChallanTransferTypeRequest(String sourceChallanNumber, Long siteId, String sourceType, String targetType, String newChallanNumber) {}
    public record SiteTransferBatchRequest(Long fromSiteId, Long toSiteId, List<ChallanLineRequest> items, BigDecimal advanceOrDeposit, String vehicleNo, String transporterName, String timeSlot, LocalDate transferDate, String notes) {}

    public record ChallanRequest(Long siteId, Long inventoryItemId, String type, String challanNumber, int quantity, BigDecimal ratePerDay, BigDecimal transportCharge, BigDecimal damagedCharge, String vehicleNo, String transporterName, String driverMobile, String ewayBillNo, String hsnCode, BigDecimal estimateValue, Double estimateWeight, String timeSlot, BigDecimal advanceOrDeposit, String notes, LocalDate challanDate, String placeOfSupplyName, String placeOfSupplyAddress, String placeOfSupplyStateCode, String placeOfSupplyGstin) {}
    public record SiteTransferRequest(Long fromSiteId, Long toSiteId, Long inventoryItemId, int quantity, String vehicleNo, String transporterName, String timeSlot, BigDecimal advanceOrDeposit, String notes, LocalDate transferDate) {}
    public record ChallanDto(Long id, String challanNumber, Long siteId, String siteName, String partyName, Long inventoryItemId, String itemName, String type, int quantity, Integer excessQuantity, BigDecimal ratePerDay, BigDecimal transportCharge, BigDecimal damagedCharge, BigDecimal advanceOrDeposit, String targetSiteName, String vehicleNo, String transporterName, String driverMobile, String ewayBillNo, String hsnCode, BigDecimal estimateValue, Double estimateWeight, String timeSlot, String notes, LocalDate challanDate, Instant createdAt, String placeOfSupplyName, String placeOfSupplyAddress, String placeOfSupplyStateCode, String placeOfSupplyGstin) {}

    // Other Charges & Payments
    public record OtherChargeLineRequest(String chargeType, String chargeTitle, BigDecimal amount, BigDecimal gstPercent) {}
    public record OtherChargeBatchRequest(Long siteId, List<OtherChargeLineRequest> charges, LocalDate chargeDate) {}
    public record OtherChargeRequest(Long siteId, String chargeType, String chargeTitle, String description, BigDecimal amount, BigDecimal gstPercent, LocalDate chargeDate) {}
    public record OtherChargeDto(Long id, Long siteId, String siteName, String partyName, String chargeType, String chargeTitle, String description, BigDecimal amount, BigDecimal gstPercent, BigDecimal totalAmount, LocalDate chargeDate, Instant createdAt) {}

    public record PaymentRequest(Long siteId, Long invoiceId, String paymentType, String tdsSection, BigDecimal amount, BigDecimal tdsAmount, String paymentMode, String referenceNo, String notes, LocalDate paymentDate) {}
    public record PaymentDto(Long id, String receiptNumber, Long siteId, String siteName, String partyName, Long invoiceId, String invoiceNumber, String paymentType, String tdsSection, BigDecimal amount, BigDecimal tdsAmount, String paymentMode, String referenceNo, String notes, LocalDate paymentDate, Instant createdAt) {}

    // Rental Invoices
    public record InvoiceRequest(Long siteId, String customInvoiceNumber, String billDurationMode, LocalDate billingFrom, LocalDate billingTo, BigDecimal baseAmount, BigDecimal discountAmount, BigDecimal gstPercent) {}
    public record BulkInvoiceRequest(List<Long> siteIds, LocalDate billingFrom, LocalDate billingTo, BigDecimal gstPercent, BigDecimal discountPercent) {}
    public record InvoicePaymentRequest(BigDecimal paidAmount, BigDecimal tdsAmount) {}
    public record InvoiceDto(Long id, String invoiceNumber, Long siteId, String siteName, String partyName, String billDurationMode, LocalDate billingFrom, LocalDate billingTo, BigDecimal baseAmount, BigDecimal discountAmount, BigDecimal gstPercent, BigDecimal totalAmount, BigDecimal paidAmount, BigDecimal tdsAmount, String status, Instant createdAt) {}

    // Sale Invoices
    public record SaleInvoiceLineRequest(String itemName, Integer quantity, BigDecimal rate) {}
    public record SaleInvoiceRequest(
            String partyName,
            String customerGstin,
            String customInvoiceNumber,
            String address1,
            String address2,
            String place,
            String state,
            String pincode,
            String gstType,
            BigDecimal discountAmount,
            List<SaleInvoiceLineRequest> items,
            String itemsJson,
            String itemName,
            Integer quantity,
            BigDecimal unitPrice,
            BigDecimal gstPercent,
            LocalDate saleDate
    ) {}
    public record SaleInvoiceDto(
            Long id,
            String invoiceNumber,
            String partyName,
            String customerGstin,
            String address1,
            String address2,
            String place,
            String state,
            String pincode,
            String gstType,
            BigDecimal discountAmount,
            String itemsJson,
            String itemName,
            int quantity,
            BigDecimal unitPrice,
            BigDecimal gstPercent,
            BigDecimal totalAmount,
            LocalDate saleDate,
            String status,
            Instant createdAt
    ) {}

    // Reports
    public record DailyRegisterEntryDto(String entryType, String refNo, String partyOrItem, String details, BigDecimal amount, String date) {}
    public record SiteStockSummaryRowDto(Long siteId, Integer siteNumber, String siteName, String partyName, String itemName, int issuedQty, int receivedQty, int lostQty, int balanceQty, double totalWeightKg, BigDecimal totalValue) {}
    public record SiteLedgerSummaryRowDto(Long siteId, Integer siteNumber, String siteAddress, String partyName, BigDecimal billing, BigDecimal paymentIncTds, BigDecimal balance) {}
    public record BillingSummaryRowDto(Long siteId, Integer siteNumber, String partyName, String siteName, String month, BigDecimal billing) {}
    public record BillsPaymentMonthDto(String label, BigDecimal invoices, BigDecimal discount, BigDecimal payment) {}
    public record BillsPaymentChartDto(BigDecimal invoicesSum, BigDecimal paymentSum, BigDecimal netDiff, BigDecimal totalDiscount, List<BillsPaymentMonthDto> months) {}
    public record EstimatedRentMonthDto(String label, BigDecimal rent, BigDecimal consumable, BigDecimal discount, BigDecimal lost, BigDecimal payment) {}
    public record EstimatedRentChartDto(BigDecimal totalRent, BigDecimal totalConsumable, BigDecimal totalLost, BigDecimal totalAll, BigDecimal paymentReceived, BigDecimal difference, List<EstimatedRentMonthDto> months) {}
    public record PartyPendingSummaryDto(String partyName, long siteCount, int totalPendingQty, double totalPendingWeightKg, List<SitePendingItemDto> items) {}
    public record SitePendingItemDto(Long siteId, String siteName, String itemName, int pendingQty, double pendingWeightKg) {}
    public record PartyLedgerDto(String partyName, long siteCount, BigDecimal totalBilled, BigDecimal totalOtherCharges, BigDecimal totalPaid, BigDecimal totalTds, BigDecimal netDue) {}
    public record MonthlyBillingDto(String month, BigDecimal billedAmount, BigDecimal collectedAmount, BigDecimal estimatedRent) {}
    public record GstReportRowDto(String invoiceNumber, String partyName, String customerGstin, String hsnOrSac, LocalDate date, BigDecimal taxableValue, BigDecimal gstPercent, BigDecimal cgst, BigDecimal sgst, BigDecimal totalValue) {}
    public record Gstr3bSummaryDto(BigDecimal totalTaxableSupplies, BigDecimal totalCgst, BigDecimal totalSgst, BigDecimal totalTaxPayable, long invoiceCount) {}

    // Settings, Staff, Import, Usage Bills
    public record CompanySettingsDto(
            String logoDataUrl,
            String signatureDataUrl,
            Boolean addSignatureOnPdf,
            String orgRegNo,
            String officeAddress1,
            String officeAddress2,
            String officePlace,
            String officePincode,
            String officeState,
            String godownAddress1,
            String godownAddress2,
            String godownPlace,
            String godownPincode,
            String godownState,
            String hsnCode,
            String sacCode,
            Boolean applySacOnRental,
            String panNumber,
            String ewayUsername,
            String ewayPassword,
            String einvoiceUsername,
            String einvoicePassword,
            String gmailEmail,
            String gmailAppPassword,
            String challanPrefix,
            String receivingPrefix,
            Integer challanDigits,
            String challanFormat,
            String challanTerms,
            String agreementTerms,
            BigDecimal ironRatePerKg,
            String quotationTerms,
            String pdfFont,
            String pdfFontSize,
            String invoicePrefix,
            Integer invoiceDigits,
            BigDecimal sgstRate,
            BigDecimal cgstRate,
            BigDecimal defaultGstPercent,
            String bankName,
            String accountNumber,
            String ifscCode,
            String bankDetailsGst,
            String bankDetailsNonGst,
            String upiId,
            String upiIdNonGst,
            String invoiceTitle,
            String invoiceTerms,
            String saleInvoicePrefix,
            Integer saleInvoiceDigits,
            String saleInvoiceTerms,
            Boolean enableGst,
            Boolean enableEwayBill,
            Boolean enableSiteTransfer,
            Boolean enableExcessQty,
            Boolean enableLossCharges,
            Boolean enableRecurringBills,
            Boolean enableNewBillFormat,
            Boolean enableMixBilling,
            Boolean enableThermalPrinter,
            Boolean enableOneDayDiscount,
            Boolean enableOtherStore,
            Boolean enableMinimumDays,
            Boolean enable30DaysMonth,
            Boolean enableCompletedMonthlyCycles,
            Boolean enableAdvanceInvoicing,
            String pdfLanguage,
            String backupEmail,
            String financialYear,
            String gstApiProvider,
            String gstApiKey,
            String gstApiUrl,
            Boolean gstApiKeyConfigured,
            Boolean clearGstApiKey
    ) {}

    public record StaffUserRequest(String fullName, String phone, String email, String password, String permissionRole, String restrictedPermissionsJson, String assignedSupervisorName, Boolean active) {}
    public record StaffUserDto(Long id, String fullName, String phone, String email, String permissionRole, String restrictedPermissionsJson, String assignedSupervisorName, boolean active, boolean hasLogin, Instant createdAt) {}

    public record ImportDataRequest(String targetType, String financialYear, String csvText) {}
    public record ImportDataResultDto(int importedCount, String message) {}

    public record UsageBillDto(String billMonth, String planName, long activeSites, long invoicesCreated, BigDecimal totalBilling, BigDecimal amount, String dueDate, String paymentDate, String status) {}

    // Daily Godown Stock (Excel Formula View + Auto Rollover) & Production
    public record DailyStockRowDto(
            Long inventoryItemId,
            String itemName,
            String category,
            boolean isRepair,
            int sortOrder,
            int openingQty,
            int receivedQty,
            int productionQty,
            int issuedQty,
            int closingQty,
            double unitWeightKg,
            double totalWeightKg,
            String notes,
            boolean hasEntryOnDate,
            String carriedFromDate,
            String updatedBy
    ) {}

    public record DailyStockSectionDto(
            String category,
            boolean isRepair,
            int totalOpeningQty,
            int totalReceivedQty,
            int totalProductionQty,
            int totalIssuedQty,
            int totalClosingQty,
            double totalWeightKg,
            List<DailyStockRowDto> items
    ) {}

    public record DailyStockSheetDto(
            LocalDate stockDate,
            LocalDate previousDate,
            int runningMaterialIn,
            String notes,
            int totalOpeningQty,
            int totalReceivedQty,
            int totalProductionQty,
            int totalIssuedQty,
            int totalClosingQty,
            double goodStockWeightKg,
            double repairStockWeightKg,
            double totalStockWeightKg,
            double totalStockMt,
            int itemCount,
            List<DailyStockSectionDto> sections
    ) {}

    public record DailyStockRowInput(
            Long inventoryItemId,
            Integer openingQty,
            Integer receivedQty,
            Integer productionQty,
            Integer issuedQty,
            String notes
    ) {}

    public record SaveDailyStockRequest(
            LocalDate stockDate,
            Integer runningMaterialIn,
            String notes,
            List<DailyStockRowInput> rows
    ) {}

    public record ProductionRecordRequest(
            Long inventoryItemId,
            LocalDate productionDate,
            Integer quantity,
            String batchNo,
            String notes
    ) {}

    public record ProductionRecordDto(
            Long id,
            Long inventoryItemId,
            String itemName,
            String category,
            LocalDate productionDate,
            int quantity,
            double unitWeightKg,
            double totalWeightKg,
            String batchNo,
            String notes,
            String createdBy,
            Instant createdAt
    ) {}

    public record TemplateImportItemInput(
            String itemName,
            String category,
            Boolean isRepair,
            Integer sortOrder,
            Integer openingQty,
            Integer receivedQty,
            Integer productionQty,
            Integer issuedQty,
            Double unitWeightKg
    ) {}

    public record BulkExcelImportRequest(
            LocalDate stockDate,
            Integer runningMaterialIn,
            List<TemplateImportItemInput> items
    ) {}

    public record ChandigarhImportResultDto(
            int categoriesCreated,
            int itemsCreated,
            int itemsUpdated,
            int entriesSaved,
            LocalDate baselineDate,
            double goodStockWeightKg,
            double repairStockWeightKg,
            double totalStockMt,
            String message
    ) {}
}
