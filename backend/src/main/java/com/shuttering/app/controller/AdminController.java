package com.shuttering.app.controller;

import com.shuttering.app.dto.Dtos.*;
import com.shuttering.app.entity.*;
import com.shuttering.app.exception.ApiException;
import com.shuttering.app.repository.*;
import com.shuttering.app.service.AuditLogService;
import com.shuttering.app.service.CloudinaryService;
import com.shuttering.app.service.TaskPermissionService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.util.*;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private final ShutteringCompanyRepository companyRepository;
    private final AppUserRepository userRepository;
    private final SiteAccountRepository siteRepository;
    private final ItemCategoryRepository itemCategoryRepository;
    private final InventoryItemRepository inventoryRepository;
    private final ChallanRepository challanRepository;
    private final RentalInvoiceRepository invoiceRepository;
    private final PartyRepository partyRepository;
    private final VendorRepository vendorRepository;
    private final StockTransactionRepository stockTxRepository;
    private final QuotationTableConfigRepository quotationTableConfigRepository;
    private final QuotationRepository quotationRepository;
    private final SiteAgreementRepository agreementRepository;
    private final OtherChargeRepository otherChargeRepository;
    private final PaymentRecordRepository paymentRecordRepository;
    private final SaleInvoiceRepository saleInvoiceRepository;
    private final CompanySettingsRepository settingsRepository;
    private final StaffUserRepository staffUserRepository;
    private final PlatformBrandingRepository brandingRepository;
    private final AuditLogRepository auditLogRepository;
    private final DailyStockEntryRepository dailyStockEntryRepository;
    private final DailyStockMetaRepository dailyStockMetaRepository;
    private final ProductionRecordRepository productionRecordRepository;
    private final VendorChallanRepository vendorChallanRepository;
    private final MasterSheetEntryRepository masterSheetEntryRepository;
    private final CloudinaryService cloudinaryService;
    private final TaskPermissionService taskPermissionService;
    private final AuditLogService auditLogService;

    @GetMapping("/stats")
    public ResponseEntity<AdminStatsDto> getStats() {
        long totalCompanies = companyRepository.count();
        long activeCompanies = companyRepository.countByStatus(CompanyStatus.ACTIVE);
        long suspendedCompanies = companyRepository.countByStatus(CompanyStatus.SUSPENDED);
        return ResponseEntity.ok(new AdminStatsDto(
                totalCompanies,
                activeCompanies,
                suspendedCompanies,
                siteRepository.count(),
                inventoryRepository.count(),
                challanRepository.count(),
                invoiceRepository.count()
        ));
    }

    @GetMapping("/tasks")
    public ResponseEntity<List<TaskDefinitionDto>> listAllTasks() {
        return ResponseEntity.ok(taskPermissionService.allTasks());
    }

    // --- Platform-Wide Security & Activity Audit Logs ---

    @GetMapping("/audit-logs")
    public ResponseEntity<List<AuditLogDto>> listAuditLogs(
            @RequestParam(required = false) Long companyId,
            @RequestParam(required = false) String status) {
        List<AuditLog> rows = companyId != null
                ? auditLogRepository.findTop200ByCompanyIdOrderByCreatedAtDesc(companyId)
                : auditLogRepository.findTop200ByOrderByCreatedAtDesc();
        return ResponseEntity.ok(rows.stream()
                .filter(r -> status == null || status.isBlank() || "ALL".equalsIgnoreCase(status)
                        || r.getStatus().equalsIgnoreCase(status.trim()))
                .map(this::toAuditDto)
                .toList());
    }

    // --- Branding & Cloudinary Logo Management (Add / Update / Remove) ---

    @GetMapping("/branding")
    public ResponseEntity<BrandingDto> getBranding() {
        return ResponseEntity.ok(toBrandingDto(getOrInitBranding()));
    }

    @PutMapping("/branding")
    @Transactional
    public ResponseEntity<BrandingDto> updateBranding(
            @AuthenticationPrincipal AppUser admin,
            @RequestBody UpdateBrandingRequest req) {
        PlatformBranding b = getOrInitBranding();
        if (req != null) {
            if (Boolean.TRUE.equals(req.resetBrandName())) {
                b.setBrandName(PlatformBranding.DEFAULT_BRAND_NAME);
            } else if (req.brandName() != null) {
                b.setBrandName(req.brandName().trim());
            }
            if (Boolean.TRUE.equals(req.removeLogo())) {
                if (b.getLogoPublicId() != null && !b.getLogoPublicId().isBlank()) {
                    cloudinaryService.deleteImage(b.getLogoPublicId());
                }
                b.setLogoUrl("");
                b.setLogoPublicId("");
            }
            if (req.whatsappNumber() != null) {
                b.setWhatsappNumber(req.whatsappNumber().replaceAll("[^0-9]", ""));
            }
            if (req.phoneDisplay() != null) b.setPhoneDisplay(req.phoneDisplay().trim());
            if (req.supportEmail() != null) b.setSupportEmail(req.supportEmail().trim());
            if (req.grievanceEmail() != null) b.setGrievanceEmail(req.grievanceEmail().trim());
            if (req.companyAddress() != null) b.setCompanyAddress(req.companyAddress().trim());
            if (req.tagline() != null) b.setTagline(req.tagline().trim());
            if (req.playStoreUrl() != null) b.setPlayStoreUrl(req.playStoreUrl().trim());
            if (req.appStoreUrl() != null) b.setAppStoreUrl(req.appStoreUrl().trim());
            if (req.defaultCompanyPermissions() != null) {
                b.setDefaultCompanyPermissionsJson(
                        taskPermissionService.serializePermissions(req.defaultCompanyPermissions(), true));
            }
        }
        PlatformBranding saved = brandingRepository.save(b);
        auditLogService.record(admin, null, "ADMIN", "ADMIN_BRANDING_UPDATE", "SUCCESS",
                "Updated platform branding settings (name='" + saved.getBrandName() + "')");
        return ResponseEntity.ok(toBrandingDto(saved));
    }

    @PostMapping(value = "/branding/logo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Transactional
    public ResponseEntity<BrandingDto> uploadBrandingLogo(
            @AuthenticationPrincipal AppUser admin,
            @RequestParam("file") MultipartFile file) {
        PlatformBranding b = getOrInitBranding();
        String previousPublicId = b.getLogoPublicId();
        CloudinaryService.CloudinaryUploadResult uploaded =
                cloudinaryService.uploadImage(file, "skywinn/branding");
        b.setLogoUrl(uploaded.secureUrl());
        b.setLogoPublicId(uploaded.publicId());
        b = brandingRepository.save(b);
        if (previousPublicId != null && !previousPublicId.isBlank()
                && !previousPublicId.equals(uploaded.publicId())) {
            cloudinaryService.deleteImage(previousPublicId);
        }
        auditLogService.record(admin, null, "ADMIN", "ADMIN_LOGO_UPLOAD", "SUCCESS",
                "Uploaded platform brand logo to Cloudinary (" + uploaded.publicId() + ")");
        return ResponseEntity.ok(toBrandingDto(b));
    }

    @DeleteMapping("/branding/logo")
    @Transactional
    public ResponseEntity<BrandingDto> removeBrandingLogo(@AuthenticationPrincipal AppUser admin) {
        PlatformBranding b = getOrInitBranding();
        if (b.getLogoPublicId() != null && !b.getLogoPublicId().isBlank()) {
            cloudinaryService.deleteImage(b.getLogoPublicId());
        }
        b.setLogoUrl("");
        b.setLogoPublicId("");
        PlatformBranding saved = brandingRepository.save(b);
        auditLogService.record(admin, null, "ADMIN", "ADMIN_LOGO_REMOVE", "SUCCESS",
                "Removed platform brand logo from Cloudinary");
        return ResponseEntity.ok(toBrandingDto(saved));
    }

    // --- Company Management, Inspection & Per-Task Permissions ---

    @GetMapping("/companies")
    public ResponseEntity<List<CompanySummaryDto>> listCompanies() {
        List<CompanySummaryDto> list = companyRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(this::toSummary)
                .toList();
        return ResponseEntity.ok(list);
    }

    @GetMapping("/companies/{id}/details")
    public ResponseEntity<CompanyDetailDto> getCompanyDetails(@PathVariable Long id) {
        ShutteringCompany company = companyRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Company not found."));

        List<SiteAccount> siteEntities = siteRepository.findByCompanyIdOrderByUpdatedAtDesc(id);
        List<Challan> challanEntities = challanRepository.findByCompanyIdOrderByCreatedAtDesc(id);
        List<InventoryItem> invEntities = inventoryRepository.findByCompanyIdOrderByIdAsc(id);
        List<Party> partyEntities = partyRepository.findByCompanyIdOrderByCreatedAtDesc(id);
        List<Vendor> vendorEntities = vendorRepository.findByCompanyIdOrderByCreatedAtDesc(id);
        List<RentalInvoice> invoiceEntities = invoiceRepository.findByCompanyIdOrderByCreatedAtDesc(id);
        List<PaymentRecord> paymentEntities = paymentRecordRepository.findByCompanyIdOrderByCreatedAtDesc(id);
        List<SaleInvoice> saleEntities = saleInvoiceRepository.findByCompanyIdOrderByCreatedAtDesc(id);
        List<StaffUser> staffEntities = staffUserRepository.findByCompanyIdOrderByCreatedAtDesc(id);
        List<AuditLog> auditEntities = auditLogRepository.findTop200ByCompanyIdOrderByCreatedAtDesc(id);
        String logoUrl = settingsRepository.findByCompanyId(id).map(CompanySettings::getLogoDataUrl).orElse("");

        Map<Long, int[]> sitePendingMap = new HashMap<>();
        Map<Long, Double> siteWeightMap = new HashMap<>();
        for (Challan c : challanEntities) {
            int sign = switch (c.getType()) {
                case ISSUE, TRANSFER_IN -> 1;
                case RECEIVE, RECEIVE_EXCESS, LOST, TRANSFER_OUT -> -1;
            };
            sitePendingMap.computeIfAbsent(c.getSite().getId(), k -> new int[1])[0] += sign * c.getQuantity();
            siteWeightMap.merge(c.getSite().getId(), sign * c.getQuantity() * c.getInventoryItem().getUnitWeightKg(), Double::sum);
        }

        List<SiteDto> sites = siteEntities.stream().map(s -> {
            int pendingQty = Math.max(0, sitePendingMap.getOrDefault(s.getId(), new int[1])[0]);
            double pendingWt = Math.max(0.0, Math.round(siteWeightMap.getOrDefault(s.getId(), 0.0) * 100.0) / 100.0);
            return new SiteDto(
                    s.getId(), s.getSiteNumber(), s.getPartyId(), s.getPartyName(), s.getSiteName(),
                    s.getAddressLine2(), s.getOpeningBalance(), s.getGstin(), s.getPhone(), s.getAddress(),
                    s.getRentalType(), s.getAgreementId(), s.getAgreementTitle(), s.getAccountType(),
                    s.isRecurringBills(), s.getGstMode(), s.getAdditionalInfo(), s.getStatus().name(),
                    s.getBalanceDue(), pendingQty, pendingWt, s.getLastPaymentAt(), s.getLastActivityAt(), s.getUpdatedAt()
            );
        }).toList();

        List<InventoryDto> inventory = invEntities.stream().map(i -> new InventoryDto(
                i.getId(),
                i.getItemName() != null ? i.getItemName().toUpperCase(java.util.Locale.ROOT) : "",
                i.getItemSize() != null ? i.getItemSize().toUpperCase(java.util.Locale.ROOT) : "",
                i.getCategory(),
                i.getAvailableQty(), i.getIssuedQty(), i.getLostQty(), i.getHiredQty(),
                i.getScrappedQty(), i.getSoldQty() != null ? i.getSoldQty() : 0,
                i.getUnitWeightKg(), i.getDailyRate(), i.getUnitValue(),
                Boolean.TRUE.equals(i.getRunningLengthMode()), i.getLengthMtr(), i.getDescription()
        )).toList();

        List<PartyDto> parties = partyEntities.stream().map(p -> {
            String st = (p.getStatus() != null && !p.getStatus().isBlank())
                    ? p.getStatus().trim().toUpperCase()
                    : (Boolean.FALSE.equals(p.getActive()) ? "INACTIVE" : "ACTIVE");
            return new PartyDto(
                    p.getId(), p.getPartyCode(), p.getGstRegistrationType(), p.getGstin(), p.getPan(),
                    p.getName(), p.getBillingAddress(), p.getBillingAddressLine2(), p.getPlace(), p.getPincode(),
                    p.getState(), p.getPhone(), p.getEmail(), p.getAddress(), p.getCity(), p.getNotes(), p.getCreatedAt(),
                    !"INACTIVE".equals(st), st,
                    p.getWorkOrdersJson() != null ? p.getWorkOrdersJson() : "[]",
                    p.getTotalWorkOrderTons() != null ? p.getTotalWorkOrderTons() : 0.0,
                    p.getAgreementSigned() != null ? p.getAgreementSigned() : "NO",
                    p.getSecurityAmount() != null ? p.getSecurityAmount() : 0.0,
                    p.getSecurityCheque() != null ? p.getSecurityCheque() : "NO",
                    p.getSecurityChequeBlank() != null && !p.getSecurityChequeBlank().isBlank()
                            ? p.getSecurityChequeBlank()
                            : ("YES".equalsIgnoreCase(p.getSecurityCheque()) ? "NO" : "NOT_GIVEN"),
                    p.getSecurityChequeExpiryDate() != null ? p.getSecurityChequeExpiryDate() : ""
            );
        }).toList();

        List<VendorDto> vendors = vendorEntities.stream().map(v -> new VendorDto(
                v.getId(), v.getGstRegistrationType(), v.getGstin(), v.getPan(), v.getName(),
                v.getAddress(), v.getAddressLine2(), v.getPlace(), v.getPincode(), v.getState(),
                v.getPhone(), v.getNotes(), v.getCreatedAt(),
                v.getShipName(), v.getShipAddress(), v.getShipAddressLine2(),
                v.getShipPlace(), v.getShipPincode(), v.getShipState(), v.getShipGstin(),
                v.getActive() == null || Boolean.TRUE.equals(v.getActive())
        )).toList();

        List<ChallanDto> challans = challanEntities.stream().map(c -> new ChallanDto(
                c.getId(), c.getChallanNumber(), c.getSite().getId(), c.getSite().getSiteName(),
                c.getSite().getPartyName(), c.getInventoryItem().getId(),
                c.getInventoryItem().getItemName() != null ? c.getInventoryItem().getItemName().toUpperCase(java.util.Locale.ROOT) : "",
                c.getType().name(), c.getQuantity(), c.getExcessQuantity(), c.getRatePerDay(),
                c.getTransportCharge(), c.getDamagedCharge(), c.getAdvanceOrDeposit(),
                c.getTargetSiteName(), c.getVehicleNo(), c.getTransporterName(), c.getDriverMobile(),
                c.getEwayBillNo(), c.getHsnCode(), c.getEstimateValue(), c.getEstimateWeight(), c.getTimeSlot(),
                c.getNotes(), c.getChallanDate(), c.getCreatedAt(),
                c.getPlaceOfSupplyName(), c.getPlaceOfSupplyAddress(), c.getPlaceOfSupplyStateCode(), c.getPlaceOfSupplyGstin()
        )).toList();

        List<InvoiceDto> invoices = invoiceEntities.stream().map(inv -> new InvoiceDto(
                inv.getId(), inv.getInvoiceNumber(), inv.getSite().getId(), inv.getSite().getSiteName(),
                inv.getSite().getPartyName(), inv.getBillDurationMode(), inv.getBillingFrom(), inv.getBillingTo(),
                inv.getBaseAmount(), inv.getDiscountAmount(), inv.getGstPercent(), inv.getTotalAmount(),
                inv.getPaidAmount(), inv.getTdsAmount(), inv.getStatus(), inv.getCreatedAt()
        )).toList();

        List<PaymentDto> payments = paymentEntities.stream().map(p -> new PaymentDto(
                p.getId(), p.getReceiptNumber(), p.getSite().getId(), p.getSite().getSiteName(),
                p.getSite().getPartyName(), p.getInvoice() != null ? p.getInvoice().getId() : null,
                p.getInvoice() != null ? p.getInvoice().getInvoiceNumber() : null, p.getPaymentType(),
                p.getTdsSection(), p.getAmount(), p.getTdsAmount(), p.getPaymentMode(),
                p.getReferenceNo(), p.getNotes(), p.getPaymentDate(), p.getCreatedAt()
        )).toList();

        List<SaleInvoiceDto> saleInvoices = saleEntities.stream().map(s -> new SaleInvoiceDto(
                s.getId(), s.getInvoiceNumber(), s.getPartyName(), s.getCustomerGstin(),
                s.getAddress1(), s.getAddress2(), s.getPlace(), s.getState(), s.getPincode(),
                s.getGstType(), s.getDiscountAmount() != null ? s.getDiscountAmount() : BigDecimal.ZERO,
                s.getItemsJson(), s.getItemName(), s.getQuantity(), s.getUnitPrice(),
                s.getGstPercent(), s.getTotalAmount(), s.getSaleDate(), s.getStatus(), s.getCreatedAt()
        )).toList();

        List<StaffUserDto> staffUsers = staffEntities.stream().map(s -> new StaffUserDto(
                s.getId(), s.getFullName(), s.getPhone(), s.getEmail(), s.getPermissionRole(),
                s.getRestrictedPermissionsJson(),
                s.getAssignedSupervisorName() != null ? s.getAssignedSupervisorName() : "",
                s.isActive(),
                userRepository.findByStaffUserId(s.getId()).isPresent(), s.getCreatedAt()
        )).toList();

        int totalStockQty = invEntities.stream().mapToInt(InventoryItem::getAvailableQty).sum();
        int totalIssuedQty = invEntities.stream().mapToInt(InventoryItem::getIssuedQty).sum();
        int totalLostQty = invEntities.stream().mapToInt(InventoryItem::getLostQty).sum();
        BigDecimal totalBilled = invoiceEntities.stream().map(RentalInvoice::getTotalAmount).reduce(BigDecimal.ZERO, BigDecimal::add)
                .add(saleEntities.stream().map(SaleInvoice::getTotalAmount).reduce(BigDecimal.ZERO, BigDecimal::add));
        BigDecimal totalCollected = paymentEntities.stream()
                .filter(p -> !"Refunded".equalsIgnoreCase(p.getPaymentType()))
                .map(p -> p.getAmount().add(p.getTdsAmount()))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalPendingDue = siteEntities.stream().map(SiteAccount::getBalanceDue).reduce(BigDecimal.ZERO, BigDecimal::add);

        return ResponseEntity.ok(new CompanyDetailDto(
                toSummary(company),
                company.getAddress() != null ? company.getAddress() : "",
                logoUrl != null ? logoUrl : "",
                parties.size(),
                vendors.size(),
                challans.size(),
                payments.size(),
                saleInvoices.size(),
                staffUsers.size(),
                totalStockQty,
                totalIssuedQty,
                totalLostQty,
                totalBilled,
                totalCollected,
                totalPendingDue,
                sites,
                inventory,
                parties,
                vendors,
                challans,
                invoices,
                payments,
                saleInvoices,
                staffUsers,
                auditEntities.stream().map(this::toAuditDto).toList()
        ));
    }

    @PatchMapping("/companies/{id}/status")
    @Transactional
    public ResponseEntity<CompanySummaryDto> updateStatus(
            @AuthenticationPrincipal AppUser admin,
            @PathVariable Long id,
            @RequestBody UpdateCompanyStatusRequest req) {
        ShutteringCompany company = companyRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Company not found."));

        CompanyStatus nextStatus;
        try {
            nextStatus = CompanyStatus.valueOf(req.status().trim().toUpperCase());
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid status. Use ACTIVE or SUSPENDED.");
        }

        company.setStatus(nextStatus);
        company = companyRepository.save(company);
        auditLogService.record(admin, company, "ADMIN", "ADMIN_STATUS_CHANGE", "SUCCESS",
                "Changed status of '" + company.getCompanyName() + "' to " + nextStatus.name());
        return ResponseEntity.ok(toSummary(company));
    }

    @PatchMapping("/companies/{id}/plan")
    @Transactional
    public ResponseEntity<CompanySummaryDto> updatePlan(
            @AuthenticationPrincipal AppUser admin,
            @PathVariable Long id,
            @RequestBody UpdateCompanyPlanRequest req) {
        ShutteringCompany company = companyRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Company not found."));
        if (req.planType() == null || req.planType().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Plan type is required.");
        }
        String nextPlan = req.planType().trim().toUpperCase();
        company.setPlanType(nextPlan);
        company = companyRepository.save(company);
        auditLogService.record(admin, company, "ADMIN", "ADMIN_PLAN_CHANGE", "SUCCESS",
                "Changed plan of '" + company.getCompanyName() + "' to " + nextPlan);
        return ResponseEntity.ok(toSummary(company));
    }

    @PutMapping("/companies/{id}/permissions")
    @Transactional
    public ResponseEntity<CompanySummaryDto> updatePermissions(
            @AuthenticationPrincipal AppUser admin,
            @PathVariable Long id,
            @RequestBody UpdateCompanyPermissionsRequest req) {
        ShutteringCompany company = companyRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Company not found."));
        Map<String, Boolean> input = req != null ? req.permissions() : null;
        company.setPermissionsJson(taskPermissionService.serializePermissions(input, true));
        company = companyRepository.save(company);
        long allowed = taskPermissionService.parsePermissions(company.getPermissionsJson(), true).values()
                .stream().filter(Boolean::booleanValue).count();
        auditLogService.record(admin, company, "ADMIN", "ADMIN_PERMISSIONS_UPDATE", "SUCCESS",
                "Updated task permissions for '" + company.getCompanyName() + "' (" + allowed + "/" + taskPermissionService.allTasks().size() + " allowed)");
        return ResponseEntity.ok(toSummary(company));
    }

    @DeleteMapping("/companies/{id}")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteCompany(
            @AuthenticationPrincipal AppUser admin,
            @PathVariable Long id) {
        ShutteringCompany company = companyRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Company not found."));
        String deletedName = company.getCompanyName();
        paymentRecordRepository.deleteByCompanyId(id);
        otherChargeRepository.deleteByCompanyId(id);
        challanRepository.deleteByCompanyId(id);
        invoiceRepository.deleteByCompanyId(id);
        saleInvoiceRepository.deleteByCompanyId(id);
        stockTxRepository.deleteByCompanyId(id);
        dailyStockEntryRepository.deleteByCompanyId(id);
        dailyStockMetaRepository.deleteByCompanyId(id);
        productionRecordRepository.deleteByCompanyId(id);
        vendorChallanRepository.deleteByCompanyId(id);
        masterSheetEntryRepository.deleteByCompanyId(id);
        agreementRepository.deleteByCompanyId(id);
        quotationRepository.deleteByCompanyId(id);
        quotationTableConfigRepository.deleteByCompanyId(id);
        siteRepository.deleteByCompanyId(id);
        inventoryRepository.deleteByCompanyId(id);
        itemCategoryRepository.deleteByCompanyId(id);
        partyRepository.deleteByCompanyId(id);
        vendorRepository.deleteByCompanyId(id);
        userRepository.deleteByCompanyId(id);
        staffUserRepository.deleteByCompanyId(id);
        settingsRepository.deleteByCompanyId(id);
        auditLogRepository.deleteByCompanyId(id);
        companyRepository.deleteById(id);
        auditLogService.record(admin, null, "ADMIN", "ADMIN_DELETE_COMPANY", "SUCCESS",
                "Deleted company '" + deletedName + "' (ID " + id + ")");
        return ResponseEntity.ok(Map.of("message", "Company and its data deleted."));
    }

    private PlatformBranding getOrInitBranding() {
        return brandingRepository.findFirstByOrderByIdAsc()
                .orElseGet(() -> brandingRepository.save(PlatformBranding.builder()
                        .brandName(PlatformBranding.DEFAULT_BRAND_NAME)
                        .defaultCompanyPermissionsJson(taskPermissionService.serializePermissions(null, true))
                        .build()));
    }

    private BrandingDto toBrandingDto(PlatformBranding b) {
        return new BrandingDto(
                b.getBrandName() != null ? b.getBrandName() : "",
                b.getLogoUrl() != null ? b.getLogoUrl() : "",
                b.getLogoPublicId() != null ? b.getLogoPublicId() : "",
                b.getWhatsappNumber() != null ? b.getWhatsappNumber() : PlatformBranding.DEFAULT_WHATSAPP,
                b.getPhoneDisplay() != null ? b.getPhoneDisplay() : PlatformBranding.DEFAULT_PHONE_DISPLAY,
                b.getSupportEmail() != null ? b.getSupportEmail() : PlatformBranding.DEFAULT_SUPPORT_EMAIL,
                b.getGrievanceEmail() != null ? b.getGrievanceEmail() : PlatformBranding.DEFAULT_GRIEVANCE_EMAIL,
                b.getCompanyAddress() != null ? b.getCompanyAddress() : PlatformBranding.DEFAULT_ADDRESS,
                b.getTagline() != null ? b.getTagline() : PlatformBranding.DEFAULT_TAGLINE,
                b.getPlayStoreUrl() != null ? b.getPlayStoreUrl() : PlatformBranding.DEFAULT_PLAY_STORE,
                b.getAppStoreUrl() != null ? b.getAppStoreUrl() : PlatformBranding.DEFAULT_APP_STORE,
                taskPermissionService.parsePermissions(b.getDefaultCompanyPermissionsJson(), true),
                b.getUpdatedAt()
        );
    }

    private AuditLogDto toAuditDto(AuditLog a) {
        return new AuditLogDto(
                a.getId(), a.getCompanyId(), a.getCompanyName(), a.getActorEmail(), a.getActorRole(),
                a.getAction(), a.getCategory(), a.getStatus(), a.getSummary(),
                a.getIpAddress(), a.getHttpMethod(), a.getRequestPath(), a.getCreatedAt()
        );
    }

    private CompanySummaryDto toSummary(ShutteringCompany c) {
        return new CompanySummaryDto(
                c.getId(),
                c.getCompanyName(),
                c.getOwnerName(),
                c.getEmail(),
                c.getPhone(),
                c.getGstin(),
                c.getCity(),
                c.getState(),
                c.getStatus().name(),
                c.getPlanType(),
                siteRepository.countByCompanyId(c.getId()),
                inventoryRepository.countByCompanyId(c.getId()),
                invoiceRepository.countByCompanyId(c.getId()),
                taskPermissionService.parsePermissions(c.getPermissionsJson(), true),
                c.getCreatedAt()
        );
    }
}
