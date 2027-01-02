package com.shuttering.app.controller;

import com.shuttering.app.dto.Dtos.*;
import com.shuttering.app.entity.*;
import com.shuttering.app.exception.ApiException;
import com.shuttering.app.repository.*;
import com.shuttering.app.service.AuthService;
import com.shuttering.app.service.TaskPermissionService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

@RestController
@RequestMapping("/api/company")
@RequiredArgsConstructor
public class CompanyErpController {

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
    private final DailyStockEntryRepository dailyStockEntryRepository;
    private final DailyStockMetaRepository dailyStockMetaRepository;
    private final ProductionRecordRepository productionRecordRepository;
    private final VendorChallanRepository vendorChallanRepository;
    private final com.shuttering.app.service.DailyGodownStockService dailyGodownStockService;
    private final AuthService authService;
    private final TaskPermissionService taskPermissionService;
    private final com.shuttering.app.service.VehicleDriverService vehicleDriverService;
    private final com.shuttering.app.service.MasterSheetSyncService masterSheetSyncService;

    // --- Profile ---

    @GetMapping("/profile")
    public ResponseEntity<UserProfileDto> getProfile(@AuthenticationPrincipal AppUser user) {
        return ResponseEntity.ok(authService.toProfileDto(user));
    }

    @PutMapping("/profile")
    @Transactional
    public ResponseEntity<UserProfileDto> updateProfile(
            @AuthenticationPrincipal AppUser user,
            @RequestBody UpdateCompanyProfileRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.SETTINGS_MANAGE);
        ShutteringCompany company = requireCompany(user);
        if (!isBlank(req.companyName())) company.setCompanyName(req.companyName().trim());
        if (!isBlank(req.ownerName())) {
            company.setOwnerName(req.ownerName().trim());
            user.setFullName(req.ownerName().trim());
            userRepository.save(user);
        }
        if (!isBlank(req.phone())) {
            company.setPhone(req.phone().trim());
            user.setPhone(req.phone().trim());
            userRepository.save(user);
        }
        if (req.gstin() != null) company.setGstin(req.gstin().trim().toUpperCase());
        if (req.address() != null) company.setAddress(req.address().trim());
        if (req.city() != null) company.setCity(req.city().trim());
        if (req.state() != null) company.setState(req.state().trim());

        companyRepository.save(company);
        return ResponseEntity.ok(authService.toProfileDto(user));
    }

    // --- Parties ---

    @GetMapping("/parties")
    public ResponseEntity<List<PartyDto>> listParties(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.PARTIES_VIEW);
        Long cid = requireCompany(user).getId();
        return ResponseEntity.ok(partyRepository.findByCompanyIdOrderByCreatedAtDesc(cid).stream().map(this::toPartyDto).toList());
    }

    @PostMapping("/parties")
    @Transactional
    public ResponseEntity<PartyDto> createParty(@AuthenticationPrincipal AppUser user, @RequestBody PartyRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.PARTIES_MANAGE);
        ShutteringCompany company = requireCompany(user);
        if (req == null || isBlank(req.name())) throw new ApiException(HttpStatus.BAD_REQUEST, "Party name is required.");
        int nextCode = (int) partyRepository.countByCompanyId(company.getId()) + 1;
        String regType = !isBlank(req.gstRegistrationType()) ? req.gstRegistrationType().trim().toUpperCase() : "REGISTERED";
        String cleanGstin = "UNREGISTERED".equals(regType) ? "" : normalizePartyGstin(req.gstin());
        assertNoDuplicatePartyGstin(company.getId(), regType, cleanGstin, null);
        String resolvedStatus = normalizePartyStatus(req.status(), req.active());
        String addr = !isBlank(req.billingAddress()) ? req.billingAddress().trim() : nvl(req.address());
        String woJson = normalizeWorkOrdersJson(req.workOrdersJson());
        double totalWoTons = computeTotalWorkOrderTons(woJson, req.totalWorkOrderTons());
        String agreement = normalizeYesNo(req.agreementSigned());
        String cheque = normalizeYesNo(req.securityCheque());
        String chequeBlank = normalizeChequeBlank(req.securityChequeBlank(), cheque);
        if ("NOT_GIVEN".equals(chequeBlank)) cheque = "NO";
        String chequeExp = "YES".equals(cheque) ? nvl(req.securityChequeExpiryDate()) : "";
        double secAmt = req.securityAmount() != null && Double.isFinite(req.securityAmount()) ? Math.max(0.0, req.securityAmount()) : 0.0;
        Party party = Party.builder()
                .company(company)
                .partyCode(nextCode)
                .gstRegistrationType(regType)
                .gstin(cleanGstin)
                .pan("UNREGISTERED".equals(regType) ? "" : nvl(req.pan()).toUpperCase())
                .name(req.name().trim())
                .billingAddress(addr)
                .billingAddressLine2(nvl(req.billingAddressLine2()))
                .place(nvl(req.place()))
                .pincode(nvl(req.pincode()))
                .state(nvl(req.state()))
                .phone(nvl(req.phone()))
                .email(nvl(req.email()))
                .address(addr)
                .city(!isBlank(req.place()) ? req.place().trim() : nvl(req.city()))
                .notes(nvl(req.notes()))
                .status(resolvedStatus)
                .active(!"INACTIVE".equals(resolvedStatus))
                .workOrdersJson(woJson)
                .totalWorkOrderTons(totalWoTons)
                .agreementSigned(agreement)
                .securityAmount(secAmt)
                .securityCheque(cheque)
                .securityChequeBlank(chequeBlank)
                .securityChequeExpiryDate(chequeExp)
                .build();
        return ResponseEntity.status(HttpStatus.CREATED).body(toPartyDto(partyRepository.save(party)));
    }

    @PutMapping("/parties/{id}")
    @Transactional
    public ResponseEntity<PartyDto> updateParty(@AuthenticationPrincipal AppUser user, @PathVariable Long id, @RequestBody PartyRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.PARTIES_MANAGE);
        Long cid = requireCompany(user).getId();
        Party p = partyRepository.findByIdAndCompanyId(id, cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Party not found."));
        String nextRegType = !isBlank(req.gstRegistrationType())
                ? req.gstRegistrationType().trim().toUpperCase()
                : (!isBlank(p.getGstRegistrationType()) ? p.getGstRegistrationType().trim().toUpperCase() : "REGISTERED");
        String nextGstin = "UNREGISTERED".equals(nextRegType)
                ? ""
                : normalizePartyGstin(req.gstin() != null ? req.gstin() : p.getGstin());
        assertNoDuplicatePartyGstin(cid, nextRegType, nextGstin, p.getId());
        if (!isBlank(req.name())) p.setName(req.name().trim());
        p.setGstRegistrationType(nextRegType);
        p.setGstin(nextGstin);
        if (req.pan() != null) p.setPan("UNREGISTERED".equals(nextRegType) ? "" : req.pan().trim().toUpperCase());
        if (req.billingAddress() != null) { p.setBillingAddress(req.billingAddress().trim()); p.setAddress(req.billingAddress().trim()); }
        if (req.billingAddressLine2() != null) p.setBillingAddressLine2(req.billingAddressLine2().trim());
        if (req.place() != null) { p.setPlace(req.place().trim()); p.setCity(req.place().trim()); }
        if (req.pincode() != null) p.setPincode(req.pincode().trim());
        if (req.state() != null) p.setState(req.state().trim());
        if (req.phone() != null) p.setPhone(req.phone().trim());
        if (req.status() != null && !req.status().isBlank()) {
            String nextStatus = normalizePartyStatus(req.status(), req.active());
            p.setStatus(nextStatus);
            p.setActive(!"INACTIVE".equals(nextStatus));
        } else if (req.active() != null) {
            p.setActive(req.active());
            p.setStatus(Boolean.TRUE.equals(req.active())
                    ? ("INTERNAL_BRANCH".equalsIgnoreCase(p.getStatus()) ? "INTERNAL_BRANCH" : "ACTIVE")
                    : "INACTIVE");
        }
        if (req.workOrdersJson() != null) {
            String woJson = normalizeWorkOrdersJson(req.workOrdersJson());
            p.setWorkOrdersJson(woJson);
            p.setTotalWorkOrderTons(computeTotalWorkOrderTons(woJson, req.totalWorkOrderTons()));
        } else if (req.totalWorkOrderTons() != null && Double.isFinite(req.totalWorkOrderTons())) {
            p.setTotalWorkOrderTons(Math.max(0.0, req.totalWorkOrderTons()));
        }
        if (req.agreementSigned() != null) {
            p.setAgreementSigned(normalizeYesNo(req.agreementSigned()));
        }
        if (req.securityAmount() != null && Double.isFinite(req.securityAmount())) {
            p.setSecurityAmount(Math.max(0.0, req.securityAmount()));
        }
        if (req.securityCheque() != null) {
            String cheque = normalizeYesNo(req.securityCheque());
            p.setSecurityCheque(cheque);
            if (!"YES".equals(cheque)) {
                p.setSecurityChequeBlank("NOT_GIVEN");
                p.setSecurityChequeExpiryDate("");
            }
        }
        if (req.securityChequeBlank() != null) {
            String blankStatus = normalizeChequeBlank(req.securityChequeBlank(), p.getSecurityCheque());
            p.setSecurityChequeBlank(blankStatus);
            if ("NOT_GIVEN".equals(blankStatus)) {
                p.setSecurityCheque("NO");
                p.setSecurityChequeExpiryDate("");
            }
        }
        if ("YES".equals(normalizeYesNo(p.getSecurityCheque())) && req.securityChequeExpiryDate() != null) {
            p.setSecurityChequeExpiryDate(req.securityChequeExpiryDate().trim());
        }
        return ResponseEntity.ok(toPartyDto(partyRepository.save(p)));
    }

    @PatchMapping("/parties/{id}/status")
    @Transactional
    public ResponseEntity<PartyDto> togglePartyStatus(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id,
            @RequestBody(required = false) ActiveStatusRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.PARTIES_MANAGE);
        Long cid = requireCompany(user).getId();
        Party p = partyRepository.findByIdAndCompanyId(id, cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Party not found."));
        String currentStatus = resolvePartyStatus(p);
        String nextStatus;
        if (req != null && req.status() != null && !req.status().isBlank()) {
            nextStatus = normalizePartyStatus(req.status(), req.active());
        } else if (req != null && req.active() != null) {
            nextStatus = Boolean.TRUE.equals(req.active()) ? "ACTIVE" : "INACTIVE";
        } else {
            nextStatus = "INACTIVE".equals(currentStatus) ? "ACTIVE" : "INACTIVE";
        }
        p.setStatus(nextStatus);
        p.setActive(!"INACTIVE".equals(nextStatus));
        return ResponseEntity.ok(toPartyDto(partyRepository.save(p)));
    }

    @DeleteMapping("/parties/{id}")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteParty(@AuthenticationPrincipal AppUser user, @PathVariable Long id) {
        taskPermissionService.requireTask(user, TaskPermissionService.PARTIES_MANAGE);
        Long cid = requireCompany(user).getId();
        Party p = partyRepository.findByIdAndCompanyId(id, cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Party not found."));
        siteRepository.findByCompanyIdOrderByUpdatedAtDesc(cid).stream()
                .filter(s -> id.equals(s.getPartyId()))
                .forEach(s -> {
                    s.setPartyId(null);
                    siteRepository.save(s);
                });
        siteRepository.flush();
        partyRepository.delete(p);
        return ResponseEntity.ok(Map.of("message", "Party deleted."));
    }

    @DeleteMapping("/parties/clear")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteAllParties(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.PARTIES_MANAGE);
        Long cid = requireCompany(user).getId();
        long count = partyRepository.countByCompanyId(cid);
        siteRepository.findByCompanyIdOrderByUpdatedAtDesc(cid).stream()
                .filter(s -> s.getPartyId() != null)
                .forEach(s -> {
                    s.setPartyId(null);
                    siteRepository.save(s);
                });
        siteRepository.flush();
        partyRepository.deleteByCompanyId(cid);
        return ResponseEntity.ok(Map.of("message", "Deleted " + count + " party record(s)."));
    }

    // --- Vendors ---

    @GetMapping("/vendors")
    public ResponseEntity<List<VendorDto>> listVendors(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireAnyTask(user, TaskPermissionService.VENDORS_MANAGE, TaskPermissionService.VENDOR_CHALLANS_VIEW);
        Long cid = requireCompany(user).getId();
        return ResponseEntity.ok(vendorRepository.findByCompanyIdOrderByCreatedAtDesc(cid).stream().map(this::toVendorDto).toList());
    }

    @PostMapping("/vendors")
    @Transactional
    public ResponseEntity<VendorDto> createVendor(@AuthenticationPrincipal AppUser user, @RequestBody VendorRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.VENDORS_MANAGE);
        ShutteringCompany company = requireCompany(user);
        if (req == null || isBlank(req.name())) throw new ApiException(HttpStatus.BAD_REQUEST, "Vendor name is required.");
        String regType = !isBlank(req.gstRegistrationType()) ? req.gstRegistrationType().trim() : "Unregistered (URP)";
        boolean isReg = "Registered".equalsIgnoreCase(regType) || "REGISTERED".equalsIgnoreCase(regType);
        Vendor v = Vendor.builder()
                .company(company)
                .gstRegistrationType(isReg ? "Registered" : "Unregistered (URP)")
                .gstin(isReg ? nvl(req.gstin()).toUpperCase() : "")
                .pan(isReg ? nvl(req.pan()).toUpperCase() : "")
                .name(req.name().trim())
                .address(nvl(req.address()))
                .addressLine2(nvl(req.addressLine2()))
                .place(nvl(req.place()))
                .pincode(nvl(req.pincode()))
                .state(nvl(req.state()))
                .phone(nvl(req.phone()))
                .notes(nvl(req.notes()))
                .shipName(nvl(req.shipName()))
                .shipAddress(nvl(req.shipAddress()))
                .shipAddressLine2(nvl(req.shipAddressLine2()))
                .shipPlace(nvl(req.shipPlace()))
                .shipPincode(nvl(req.shipPincode()))
                .shipState(nvl(req.shipState()))
                .shipGstin(nvl(req.shipGstin()).toUpperCase())
                .active(req.active() == null || Boolean.TRUE.equals(req.active()))
                .build();
        return ResponseEntity.status(HttpStatus.CREATED).body(toVendorDto(vendorRepository.save(v)));
    }

    @PutMapping("/vendors/{id}")
    @Transactional
    public ResponseEntity<VendorDto> updateVendor(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id,
            @RequestBody VendorRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.VENDORS_MANAGE);
        Long cid = requireCompany(user).getId();
        Vendor v = vendorRepository.findByIdAndCompanyId(id, cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vendor not found."));
        if (req.gstRegistrationType() != null) {
            boolean isReg = "Registered".equalsIgnoreCase(req.gstRegistrationType().trim()) || "REGISTERED".equalsIgnoreCase(req.gstRegistrationType().trim());
            v.setGstRegistrationType(isReg ? "Registered" : "Unregistered (URP)");
            if (!isReg) {
                v.setGstin("");
                v.setPan("");
            }
        }
        boolean isReg = "Registered".equalsIgnoreCase(v.getGstRegistrationType());
        if (isReg && req.gstin() != null) v.setGstin(req.gstin().trim().toUpperCase());
        if (isReg && req.pan() != null) v.setPan(req.pan().trim().toUpperCase());
        if (!isBlank(req.name())) v.setName(req.name().trim());
        if (req.address() != null) v.setAddress(req.address().trim());
        if (req.addressLine2() != null) v.setAddressLine2(req.addressLine2().trim());
        if (req.place() != null) v.setPlace(req.place().trim());
        if (req.pincode() != null) v.setPincode(req.pincode().trim());
        if (req.state() != null) v.setState(req.state().trim());
        if (req.phone() != null) v.setPhone(req.phone().trim());
        if (req.notes() != null) v.setNotes(req.notes().trim());
        if (req.shipName() != null) v.setShipName(req.shipName().trim());
        if (req.shipAddress() != null) v.setShipAddress(req.shipAddress().trim());
        if (req.shipAddressLine2() != null) v.setShipAddressLine2(req.shipAddressLine2().trim());
        if (req.shipPlace() != null) v.setShipPlace(req.shipPlace().trim());
        if (req.shipPincode() != null) v.setShipPincode(req.shipPincode().trim());
        if (req.shipState() != null) v.setShipState(req.shipState().trim());
        if (req.shipGstin() != null) v.setShipGstin(req.shipGstin().trim().toUpperCase());
        if (req.active() != null) v.setActive(req.active());
        return ResponseEntity.ok(toVendorDto(vendorRepository.save(v)));
    }

    @PatchMapping("/vendors/{id}/status")
    @Transactional
    public ResponseEntity<VendorDto> toggleVendorStatus(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id,
            @RequestBody(required = false) ActiveStatusRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.VENDORS_MANAGE);
        Long cid = requireCompany(user).getId();
        Vendor v = vendorRepository.findByIdAndCompanyId(id, cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vendor not found."));
        boolean current = v.getActive() == null || Boolean.TRUE.equals(v.getActive());
        boolean next = (req != null && req.active() != null) ? Boolean.TRUE.equals(req.active()) : !current;
        v.setActive(next);
        return ResponseEntity.ok(toVendorDto(vendorRepository.save(v)));
    }

    @DeleteMapping("/vendors/{id}")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteVendor(@AuthenticationPrincipal AppUser user, @PathVariable Long id) {
        taskPermissionService.requireTask(user, TaskPermissionService.VENDORS_MANAGE);
        Long cid = requireCompany(user).getId();
        Vendor v = vendorRepository.findByIdAndCompanyId(id, cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vendor not found."));
        // Unlink vendor from any stock transactions & vendor challans first to prevent FK errors
        stockTxRepository.findByCompanyIdOrderByCreatedAtDesc(cid).stream()
                .filter(tx -> tx.getVendor() != null && id.equals(tx.getVendor().getId()))
                .forEach(tx -> {
                    tx.setVendor(null);
                    stockTxRepository.save(tx);
                });
        vendorChallanRepository.findByCompanyIdOrderByCreatedAtDesc(cid).stream()
                .filter(vc -> vc.getVendor() != null && id.equals(vc.getVendor().getId()))
                .forEach(vc -> {
                    vc.setVendor(null);
                    vendorChallanRepository.save(vc);
                });
        stockTxRepository.flush();
        vendorChallanRepository.flush();
        vendorRepository.delete(v);
        return ResponseEntity.ok(Map.of("message", "Vendor deleted."));
    }

    @DeleteMapping("/vendors/clear")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteAllVendors(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.VENDORS_MANAGE);
        Long cid = requireCompany(user).getId();
        stockTxRepository.findByCompanyIdOrderByCreatedAtDesc(cid).stream()
                .filter(tx -> tx.getVendor() != null)
                .forEach(tx -> {
                    tx.setVendor(null);
                    stockTxRepository.save(tx);
                });
        vendorChallanRepository.findByCompanyIdOrderByCreatedAtDesc(cid).stream()
                .filter(vc -> vc.getVendor() != null)
                .forEach(vc -> {
                    vc.setVendor(null);
                    vendorChallanRepository.save(vc);
                });
        stockTxRepository.flush();
        vendorChallanRepository.flush();
        long count = vendorRepository.countByCompanyId(cid);
        vendorRepository.deleteByCompanyId(cid);
        return ResponseEntity.ok(Map.of("message", "Deleted " + count + " vendor(s)."));
    }

    // --- Quotation Table Configurations ---

    @GetMapping("/table-configurations")
    public ResponseEntity<List<QuotationTableConfigDto>> listTableConfigs(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.QUOTATIONS_VIEW);
        Long cid = requireCompany(user).getId();
        return ResponseEntity.ok(quotationTableConfigRepository.findByCompanyIdOrderByCreatedAtDesc(cid).stream().map(this::toTableConfigDto).toList());
    }

    @PostMapping("/table-configurations")
    @Transactional
    public ResponseEntity<QuotationTableConfigDto> createTableConfig(
            @AuthenticationPrincipal AppUser user,
            @RequestBody QuotationTableConfigRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.QUOTATIONS_MANAGE);
        ShutteringCompany company = requireCompany(user);
        if (req == null || isBlank(req.tableTypeName()) || isBlank(req.columnsJson())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Table type name and columns are required.");
        }
        QuotationTableConfig cfg = QuotationTableConfig.builder()
                .company(company)
                .tableTypeName(req.tableTypeName().trim())
                .columnCount(Math.max(2, Math.min(7, req.columnCount())))
                .columnsJson(req.columnsJson())
                .build();
        return ResponseEntity.status(HttpStatus.CREATED).body(toTableConfigDto(quotationTableConfigRepository.save(cfg)));
    }

    @DeleteMapping("/table-configurations/{id}")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteTableConfig(@AuthenticationPrincipal AppUser user, @PathVariable Long id) {
        taskPermissionService.requireTask(user, TaskPermissionService.QUOTATIONS_MANAGE);
        Long cid = requireCompany(user).getId();
        QuotationTableConfig cfg = quotationTableConfigRepository.findByIdAndCompanyId(id, cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Table configuration not found."));
        quotationTableConfigRepository.delete(cfg);
        return ResponseEntity.ok(Map.of("message", "Table configuration deleted."));
    }

    // --- Quotations & Agreements ---

    @GetMapping("/quotations")
    public ResponseEntity<List<QuotationDto>> listQuotations(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.QUOTATIONS_VIEW);
        Long cid = requireCompany(user).getId();
        return ResponseEntity.ok(quotationRepository.findByCompanyIdOrderByCreatedAtDesc(cid).stream().map(this::toQuotationDto).toList());
    }

    @PostMapping("/quotations")
    @Transactional
    public ResponseEntity<QuotationDto> createQuotation(@AuthenticationPrincipal AppUser user, @RequestBody QuotationRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.QUOTATIONS_MANAGE);
        ShutteringCompany company = requireCompany(user);
        if (req == null || isBlank(req.partyName())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Party name is required.");
        }
        BigDecimal gst = req.gstPercent() != null ? req.gstPercent() : new BigDecimal("18.00");
        BigDecimal rate = req.ratePerDay() != null ? req.ratePerDay() : BigDecimal.ZERO;
        int qty = req.estimatedQty() != null ? req.estimatedQty() : 0;
        BigDecimal monthlyTotal = req.estimatedMonthlyTotal() != null ? req.estimatedMonthlyTotal()
                : rate.multiply(BigDecimal.valueOf(qty)).multiply(BigDecimal.valueOf(30));

        long count = quotationRepository.countByCompanyId(company.getId()) + 1;
        Quotation q = Quotation.builder()
                .company(company)
                .quotationNumber("QT-" + String.format("%04d", count))
                .partyGstin(nvl(req.partyGstin()).toUpperCase())
                .partyName(req.partyName().trim())
                .partyAddress(nvl(req.partyAddress()))
                .siteName(nvl(req.siteName()))
                .phone(nvl(req.phone()))
                .quotationDate(req.quotationDate() != null ? req.quotationDate() : LocalDate.now())
                .quotationMessage(nvl(req.quotationMessage()))
                .labelsJson(nvl(req.labelsJson()))
                .tablesJson(nvl(req.tablesJson()))
                .showGrandSum(req.showGrandSum() == null || req.showGrandSum())
                .bankAccountDetails(nvl(req.bankAccountDetails()))
                .upiId(nvl(req.upiId()))
                .terms(nvl(req.terms()))
                .itemSummary(!isBlank(req.itemSummary()) ? req.itemSummary().trim() : "Custom Quotation")
                .estimatedQty(qty)
                .ratePerDay(rate)
                .gstPercent(gst)
                .estimatedMonthlyTotal(monthlyTotal.setScale(2, RoundingMode.HALF_UP))
                .validUntil(req.validUntil() != null ? req.validUntil() : LocalDate.now().plusDays(15))
                .status("SENT")
                .build();
        return ResponseEntity.status(HttpStatus.CREATED).body(toQuotationDto(quotationRepository.save(q)));
    }

    @PostMapping("/quotations/{id}/clone")
    @Transactional
    public ResponseEntity<QuotationDto> cloneQuotation(@AuthenticationPrincipal AppUser user, @PathVariable Long id) {
        taskPermissionService.requireTask(user, TaskPermissionService.QUOTATIONS_MANAGE);
        ShutteringCompany company = requireCompany(user);
        Quotation src = quotationRepository.findByIdAndCompanyId(id, company.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Quotation not found."));
        long count = quotationRepository.countByCompanyId(company.getId()) + 1;
        Quotation copy = Quotation.builder()
                .company(company)
                .quotationNumber("QT-" + String.format("%04d", count))
                .partyGstin(src.getPartyGstin())
                .partyName(src.getPartyName())
                .partyAddress(src.getPartyAddress())
                .siteName(src.getSiteName())
                .phone(src.getPhone())
                .quotationDate(LocalDate.now())
                .quotationMessage(src.getQuotationMessage())
                .labelsJson(src.getLabelsJson())
                .tablesJson(src.getTablesJson())
                .showGrandSum(src.isShowGrandSum())
                .bankAccountDetails(src.getBankAccountDetails())
                .upiId(src.getUpiId())
                .itemSummary(src.getItemSummary())
                .estimatedQty(src.getEstimatedQty())
                .ratePerDay(src.getRatePerDay())
                .gstPercent(src.getGstPercent())
                .estimatedMonthlyTotal(src.getEstimatedMonthlyTotal())
                .terms(src.getTerms())
                .validUntil(LocalDate.now().plusDays(15))
                .status("DRAFT")
                .build();
        return ResponseEntity.status(HttpStatus.CREATED).body(toQuotationDto(quotationRepository.save(copy)));
    }

    @DeleteMapping("/quotations/{id}")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteQuotation(@AuthenticationPrincipal AppUser user, @PathVariable Long id) {
        taskPermissionService.requireTask(user, TaskPermissionService.QUOTATIONS_MANAGE);
        Long cid = requireCompany(user).getId();
        Quotation q = quotationRepository.findByIdAndCompanyId(id, cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Quotation not found."));
        quotationRepository.delete(q);
        return ResponseEntity.ok(Map.of("message", "Quotation deleted."));
    }

    @PostMapping("/quotations/{id}/convert-agreement")
    @Transactional
    public ResponseEntity<AgreementDto> convertToAgreement(@AuthenticationPrincipal AppUser user, @PathVariable Long id) {
        taskPermissionService.requireTask(user, TaskPermissionService.QUOTATIONS_MANAGE);
        ShutteringCompany company = requireCompany(user);
        Quotation q = quotationRepository.findByIdAndCompanyId(id, company.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Quotation not found."));
        q.setStatus("ACCEPTED");
        q.setConvertedToAgreement(true);
        quotationRepository.save(q);

        long count = agreementRepository.countByCompanyId(company.getId()) + 1;
        SiteAgreement ag = SiteAgreement.builder()
                .company(company)
                .agreementNumber("AGR-" + String.format("%04d", count))
                .title(q.getPartyName() + " – Rental Agreement")
                .partyName(q.getPartyName())
                .siteName(!isBlank(q.getSiteName()) ? q.getSiteName() : q.getPartyName() + " Site")
                .rateSummary(q.getItemSummary())
                .terms(!isBlank(q.getTerms()) ? q.getTerms() : "Standard rental terms apply.")
                .startDate(LocalDate.now())
                .status("ACTIVE")
                .build();
        return ResponseEntity.status(HttpStatus.CREATED).body(toAgreementDto(agreementRepository.save(ag)));
    }

    @GetMapping("/agreements")
    public ResponseEntity<List<AgreementDto>> listAgreements(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.QUOTATIONS_VIEW);
        Long cid = requireCompany(user).getId();
        return ResponseEntity.ok(agreementRepository.findByCompanyIdOrderByCreatedAtDesc(cid).stream().map(this::toAgreementDto).toList());
    }

    @PostMapping("/agreements")
    @Transactional
    public ResponseEntity<AgreementDto> createAgreement(@AuthenticationPrincipal AppUser user, @RequestBody AgreementRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.QUOTATIONS_MANAGE);
        ShutteringCompany company = requireCompany(user);
        if (req == null || isBlank(req.partyName())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Customer / Party is required.");
        }
        long count = agreementRepository.countByCompanyId(company.getId()) + 1;
        SiteAgreement ag = SiteAgreement.builder()
                .company(company)
                .agreementNumber("AGR-" + String.format("%04d", count))
                .title(!isBlank(req.title()) ? req.title().trim() : "Rental Agreement #" + count)
                .partyId(req.partyId())
                .partyName(req.partyName().trim())
                .siteName(!isBlank(req.siteName()) ? req.siteName().trim() : req.partyName().trim() + " Site")
                .rateSummary(nvl(req.rateSummary()))
                .terms(!isBlank(req.terms()) ? req.terms() : "Standard shuttering and scaffolding rental terms apply.")
                .startDate(req.startDate() != null ? req.startDate() : LocalDate.now())
                .status("ACTIVE")
                .build();
        return ResponseEntity.status(HttpStatus.CREATED).body(toAgreementDto(agreementRepository.save(ag)));
    }

    @DeleteMapping("/agreements/{id}")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteAgreement(@AuthenticationPrincipal AppUser user, @PathVariable Long id) {
        taskPermissionService.requireTask(user, TaskPermissionService.QUOTATIONS_MANAGE);
        Long cid = requireCompany(user).getId();
        SiteAgreement ag = agreementRepository.findByIdAndCompanyId(id, cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Agreement not found."));
        agreementRepository.delete(ag);
        return ResponseEntity.ok(Map.of("message", "Agreement deleted."));
    }

    // --- Sites / Current Accounts ---

    @GetMapping("/sites")
    public ResponseEntity<List<SiteDto>> listSites(
            @AuthenticationPrincipal AppUser user,
            @RequestParam(required = false) String status) {
        taskPermissionService.requireTask(user, TaskPermissionService.SITES_VIEW);
        Long companyId = requireCompany(user).getId();
        List<SiteAccount> list;
        if (status != null && !status.isBlank() && !status.equalsIgnoreCase("ALL")) {
            SiteStatus siteStatus = SiteStatus.valueOf(status.trim().toUpperCase());
            list = siteRepository.findByCompanyIdAndStatusOrderByUpdatedAtDesc(companyId, siteStatus);
        } else {
            list = siteRepository.findByCompanyIdOrderByUpdatedAtDesc(companyId);
        }
        return ResponseEntity.ok(list.stream().map(s -> toSiteDto(companyId, s)).toList());
    }

    @PostMapping("/sites")
    @Transactional
    public ResponseEntity<SiteDto> createSite(@AuthenticationPrincipal AppUser user, @RequestBody SiteRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.SITES_MANAGE);
        ShutteringCompany company = requireCompany(user);
        if (req == null || isBlank(req.partyName()) || isBlank(req.siteName())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Party and site/shipping address are required.");
        }
        int nextNum = (int) siteRepository.countByCompanyId(company.getId()) + 1;
        BigDecimal opening = req.openingBalance() != null ? req.openingBalance() : BigDecimal.ZERO;
        SiteAccount site = SiteAccount.builder()
                .company(company)
                .siteNumber(nextNum)
                .partyId(req.partyId())
                .partyName(req.partyName().trim())
                .siteName(req.siteName().trim())
                .addressLine2(nvl(req.addressLine2()))
                .openingBalance(opening)
                .gstin(!isBlank(req.gstin()) ? req.gstin().trim().toUpperCase() : "Non-GST")
                .phone(nvl(req.phone()))
                .address(nvl(req.address()))
                .rentalType(!isBlank(req.rentalType()) ? req.rentalType().trim() : "Per Pc Only")
                .agreementId(req.agreementId())
                .agreementTitle(nvl(req.agreementTitle()))
                .accountType(!isBlank(req.accountType()) ? req.accountType().trim() : "RENT_OUT")
                .recurringBills(req.recurringBills() == null || req.recurringBills())
                .gstMode(!isBlank(req.gstMode()) ? req.gstMode().trim().toUpperCase() : "NO_GST")
                .additionalInfo(nvl(req.additionalInfo()))
                .status(SiteStatus.CURRENT)
                .balanceDue(opening)
                .build();
        site = siteRepository.save(site);
        return ResponseEntity.status(HttpStatus.CREATED).body(toSiteDto(company.getId(), site));
    }

    @PutMapping("/sites/{id}")
    @Transactional
    public ResponseEntity<SiteDto> updateSite(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id,
            @RequestBody SiteRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.SITES_MANAGE);
        Long companyId = requireCompany(user).getId();
        SiteAccount site = siteRepository.findByIdAndCompanyId(id, companyId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Site not found."));
        if (req.partyId() != null) site.setPartyId(req.partyId());
        if (!isBlank(req.partyName())) site.setPartyName(req.partyName().trim());
        if (!isBlank(req.siteName())) site.setSiteName(req.siteName().trim());
        if (req.addressLine2() != null) site.setAddressLine2(req.addressLine2().trim());
        if (req.openingBalance() != null) {
            BigDecimal oldOpening = site.getOpeningBalance() != null ? site.getOpeningBalance() : BigDecimal.ZERO;
            BigDecimal delta = req.openingBalance().subtract(oldOpening);
            site.setOpeningBalance(req.openingBalance());
            site.setBalanceDue((site.getBalanceDue() != null ? site.getBalanceDue() : BigDecimal.ZERO).add(delta));
        }
        if (req.gstin() != null) site.setGstin(!isBlank(req.gstin()) ? req.gstin().trim().toUpperCase() : "Non-GST");
        if (req.phone() != null) site.setPhone(req.phone().trim());
        if (req.address() != null) site.setAddress(req.address().trim());
        if (!isBlank(req.rentalType())) site.setRentalType(req.rentalType().trim());
        if (req.agreementId() != null) site.setAgreementId(req.agreementId());
        if (req.agreementTitle() != null) site.setAgreementTitle(req.agreementTitle().trim());
        if (!isBlank(req.accountType())) site.setAccountType(req.accountType().trim());
        if (req.recurringBills() != null) site.setRecurringBills(req.recurringBills());
        if (!isBlank(req.gstMode())) site.setGstMode(req.gstMode().trim().toUpperCase());
        if (req.additionalInfo() != null) site.setAdditionalInfo(req.additionalInfo().trim());
        return ResponseEntity.ok(toSiteDto(companyId, siteRepository.save(site)));
    }

    @DeleteMapping("/sites/{id}")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteSite(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id,
            @RequestParam(defaultValue = "false") boolean force) {
        taskPermissionService.requireTask(user, TaskPermissionService.SITES_MANAGE);
        ShutteringCompany company = requireCompany(user);
        Long companyId = company.getId();
        SiteAccount site = siteRepository.findByIdAndCompanyId(id, companyId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Site not found."));
        List<Challan> siteChallans = challanRepository.findByCompanyIdAndSiteIdOrderByCreatedAtDesc(companyId, id);
        List<RentalInvoice> siteInvoices = invoiceRepository.findByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                .filter(inv -> inv.getSite() != null && id.equals(inv.getSite().getId())).toList();
        List<PaymentRecord> sitePayments = paymentRecordRepository.findByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                .filter(pay -> pay.getSite() != null && id.equals(pay.getSite().getId())).toList();
        List<OtherCharge> siteCharges = otherChargeRepository.findByCompanyIdAndSiteIdOrderByCreatedAtDesc(companyId, id);
        if (!force && (!siteChallans.isEmpty() || !siteInvoices.isEmpty() || !sitePayments.isEmpty())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot delete site with linked challans, invoices, or payments. Use Force Delete as Owner to remove it.");
        }
        if (force) {
            if (user.getStaffUserId() != null) {
                taskPermissionService.requireTask(user, TaskPermissionService.OWNER_FORCE_DELETE);
            }
            for (PaymentRecord p : sitePayments) paymentRecordRepository.delete(p);
            for (OtherCharge oc : siteCharges) otherChargeRepository.delete(oc);
            for (RentalInvoice inv : siteInvoices) invoiceRepository.delete(inv);
            for (Challan c : siteChallans) {
                reverseChallanStock(company, c);
                challanRepository.delete(c);
            }
        }
        siteRepository.delete(site);
        return ResponseEntity.ok(Map.of("message", "Site deleted."));
    }

    @DeleteMapping("/sites/clear")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteAllSites(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.SITES_MANAGE);
        Long companyId = requireCompany(user).getId();
        List<SiteAccount> allSites = siteRepository.findByCompanyIdOrderByUpdatedAtDesc(companyId);
        List<Challan> allChallans = challanRepository.findByCompanyIdOrderByCreatedAtDesc(companyId);
        List<RentalInvoice> allInvoices = invoiceRepository.findByCompanyIdOrderByCreatedAtDesc(companyId);
        List<PaymentRecord> allPayments = paymentRecordRepository.findByCompanyIdOrderByCreatedAtDesc(companyId);
        java.util.Set<Long> blocked = new java.util.HashSet<>();
        allChallans.forEach(c -> { if (c.getSite() != null) blocked.add(c.getSite().getId()); });
        allInvoices.forEach(i -> { if (i.getSite() != null) blocked.add(i.getSite().getId()); });
        allPayments.forEach(p -> { if (p.getSite() != null) blocked.add(p.getSite().getId()); });
        int deleted = 0;
        int skipped = 0;
        for (SiteAccount s : allSites) {
            if (blocked.contains(s.getId())) {
                skipped++;
            } else {
                siteRepository.delete(s);
                deleted++;
            }
        }
        String msg = skipped > 0
                ? "Deleted " + deleted + " site(s). Skipped " + skipped + " site(s) that have linked challans, invoices, or payments."
                : "Deleted " + deleted + " site(s).";
        return ResponseEntity.ok(Map.of("message", msg));
    }

    @PatchMapping("/sites/{id}/status")
    @Transactional
    public ResponseEntity<SiteDto> updateSiteStatus(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id,
            @RequestBody SiteStatusRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.SITES_MANAGE);
        Long companyId = requireCompany(user).getId();
        SiteAccount site = siteRepository.findByIdAndCompanyId(id, companyId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Site not found."));
        site.setStatus(SiteStatus.valueOf(req.status().trim().toUpperCase()));
        return ResponseEntity.ok(toSiteDto(companyId, siteRepository.save(site)));
    }

    @GetMapping("/sites/{siteId}/pending-items")
    public ResponseEntity<List<SitePendingItemSummaryDto>> listSitePendingItems(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long siteId) {
        taskPermissionService.requireTask(user, TaskPermissionService.SITES_VIEW);
        Long companyId = requireCompany(user).getId();
        siteRepository.findByIdAndCompanyId(siteId, companyId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Site not found."));

        Map<Long, Integer> qtyByItem = new LinkedHashMap<>();
        Map<Long, BigDecimal> rateByItem = new HashMap<>();
        Map<Long, InventoryItem> itemMap = new HashMap<>();

        List<Challan> challans = challanRepository.findByCompanyIdAndSiteIdOrderByCreatedAtDesc(companyId, siteId);
        for (Challan c : challans) {
            InventoryItem inv = c.getInventoryItem();
            itemMap.putIfAbsent(inv.getId(), inv);
            qtyByItem.merge(inv.getId(), signForChallan(c.getType()) * c.getQuantity(), Integer::sum);
            rateByItem.putIfAbsent(inv.getId(), c.getRatePerDay());
        }

        List<SitePendingItemSummaryDto> result = new ArrayList<>();
        for (var entry : qtyByItem.entrySet()) {
            int qty = entry.getValue();
            if (qty > 0) {
                InventoryItem inv = itemMap.get(entry.getKey());
                BigDecimal rate = rateByItem.getOrDefault(inv.getId(), inv.getDailyRate());
                result.add(new SitePendingItemSummaryDto(
                        inv.getId(), inv.getItemName(), inv.getCategory(), qty, rate, inv.getUnitWeightKg()
                ));
            }
        }
        return ResponseEntity.ok(result);
    }

    // --- Item Categories, Godown Stock & Stock Transactions ---

    @GetMapping("/item-categories")
    public ResponseEntity<List<ItemCategoryDto>> listItemCategories(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.INVENTORY_VIEW);
        Long companyId = requireCompany(user).getId();
        return ResponseEntity.ok(itemCategoryRepository.findByCompanyIdOrderByNameAsc(companyId).stream().map(this::toCategoryDto).toList());
    }

    @PostMapping("/item-categories")
    @Transactional
    public ResponseEntity<ItemCategoryDto> createItemCategory(
            @AuthenticationPrincipal AppUser user,
            @RequestBody ItemCategoryRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.INVENTORY_MANAGE);
        ShutteringCompany company = requireCompany(user);
        if (req == null || isBlank(req.name())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Category name is required.");
        }
        String name = req.name().trim();
        itemCategoryRepository.findByCompanyIdAndNameIgnoreCase(company.getId(), name).ifPresent(existing -> {
            throw new ApiException(HttpStatus.CONFLICT, "Category already exists.");
        });
        ItemCategory cat = ItemCategory.builder()
                .company(company)
                .name(name)
                .oneDayDiscount(Boolean.TRUE.equals(req.oneDayDiscount()))
                .isPlate(Boolean.TRUE.equals(req.isPlate()))
                .build();
        return ResponseEntity.status(HttpStatus.CREATED).body(toCategoryDto(itemCategoryRepository.save(cat)));
    }

    @PutMapping("/item-categories/{id}")
    @Transactional
    public ResponseEntity<ItemCategoryDto> updateItemCategory(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id,
            @RequestBody ItemCategoryRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.INVENTORY_MANAGE);
        Long companyId = requireCompany(user).getId();
        ItemCategory cat = itemCategoryRepository.findByIdAndCompanyId(id, companyId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Category not found."));
        String oldName = cat.getName();
        if (!isBlank(req.name())) {
            String nextName = req.name().trim();
            cat.setName(nextName);
            if (!nextName.equals(oldName)) {
                for (InventoryItem item : inventoryRepository.findByCompanyIdOrderByIdAsc(companyId)) {
                    if (oldName.equalsIgnoreCase(item.getCategory())) {
                        item.setCategory(nextName);
                        if (!isBlank(item.getItemSize())) {
                            item.setItemName(nextName + " " + item.getItemSize());
                        }
                        inventoryRepository.save(item);
                    }
                }
            }
        }
        if (req.oneDayDiscount() != null) cat.setOneDayDiscount(req.oneDayDiscount());
        if (req.isPlate() != null) cat.setPlate(req.isPlate());
        return ResponseEntity.ok(toCategoryDto(itemCategoryRepository.save(cat)));
    }

    @DeleteMapping("/item-categories/{id}")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteItemCategory(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id,
            @RequestParam(defaultValue = "false") boolean force) {
        taskPermissionService.requireTask(user, TaskPermissionService.GODOWN_ITEM_DELETE);
        Long companyId = requireCompany(user).getId();
        ItemCategory cat = itemCategoryRepository.findByIdAndCompanyId(id, companyId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Category not found."));
        List<InventoryItem> catItems = inventoryRepository.findByCompanyIdOrderByIdAsc(companyId).stream()
                .filter(i -> cat.getName().equalsIgnoreCase(i.getCategory()))
                .toList();
        if (!force) {
            for (InventoryItem i : catItems) {
                boolean hasChallans = challanRepository.findByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                        .anyMatch(c -> c.getInventoryItem() != null && i.getId().equals(c.getInventoryItem().getId()));
                boolean hasVendorChallans = !vendorChallanRepository.findByCompanyIdAndInventoryItemId(companyId, i.getId()).isEmpty();
                if (i.getIssuedQty() > 0 || hasChallans || hasVendorChallans) {
                    throw new ApiException(HttpStatus.BAD_REQUEST,
                            "Category has items linked to challans or currently issued. Use Force Delete as Owner to remove it.");
                }
            }
        } else if (user.getStaffUserId() != null) {
            taskPermissionService.requireTask(user, TaskPermissionService.OWNER_FORCE_DELETE);
        }
        for (InventoryItem i : catItems) {
            Long itemId = i.getId();
            stockTxRepository.deleteByCompanyIdAndInventoryItemId(companyId, itemId);
            vendorChallanRepository.deleteByCompanyIdAndInventoryItemId(companyId, itemId);
            challanRepository.findByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                    .filter(c -> c.getInventoryItem() != null && itemId.equals(c.getInventoryItem().getId()))
                    .forEach(challanRepository::delete);
            dailyStockEntryRepository.deleteByCompanyIdAndInventoryItemId(companyId, itemId);
            productionRecordRepository.deleteByCompanyIdAndInventoryItemId(companyId, itemId);
        }
        inventoryRepository.flush();
        for (InventoryItem i : catItems) {
            inventoryRepository.delete(i);
        }
        itemCategoryRepository.delete(cat);
        return ResponseEntity.ok(Map.of("message", "Category deleted."));
    }

    @GetMapping("/inventory")
    public ResponseEntity<List<InventoryDto>> listInventory(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.INVENTORY_VIEW);
        Long companyId = requireCompany(user).getId();
        return ResponseEntity.ok(inventoryRepository.findByCompanyIdOrderByIdAsc(companyId).stream().map(this::toInventoryDto).toList());
    }

    @PostMapping("/inventory")
    @Transactional
    public ResponseEntity<InventoryDto> createInventoryItem(@AuthenticationPrincipal AppUser user, @RequestBody InventoryRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.INVENTORY_MANAGE);
        ShutteringCompany company = requireCompany(user);
        InventoryItem item = buildAndSaveInventoryItem(company, req);
        return ResponseEntity.status(HttpStatus.CREATED).body(toInventoryDto(item));
    }

    @PostMapping("/inventory/batch")
    @Transactional
    public ResponseEntity<List<InventoryDto>> createInventoryBatch(
            @AuthenticationPrincipal AppUser user,
            @RequestBody InventoryBatchRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.INVENTORY_MANAGE);
        ShutteringCompany company = requireCompany(user);
        if (req == null || isBlank(req.category()) || req.items() == null || req.items().isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Category and at least one item size are required.");
        }
        List<InventoryDto> saved = new ArrayList<>();
        java.util.Set<String> seenInBatch = new java.util.HashSet<>();
        for (InventoryRequest line : req.items()) {
            String candidateName = !isBlank(line.itemName())
                    ? line.itemName().trim()
                    : (!isBlank(line.itemSize()) ? req.category().trim() + " " + line.itemSize().trim() : "");
            String normKey = normalizeItemKey(candidateName);
            if (!normKey.isEmpty() && !seenInBatch.add(normKey)) {
                throw new ApiException(HttpStatus.CONFLICT,
                        "Duplicate item: \"" + normKey + "\" is listed more than once.");
            }
            InventoryRequest enriched = new InventoryRequest(
                    line.itemName(), line.itemSize(), req.category(), line.availableQty(),
                    line.unitWeightKg(), line.dailyRate(), line.unitValue(),
                    line.runningLengthMode(), line.lengthMtr(), line.description()
            );
            saved.add(toInventoryDto(buildAndSaveInventoryItem(company, enriched)));
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @PutMapping("/inventory/{id}")
    @Transactional
    public ResponseEntity<InventoryDto> updateInventoryItem(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id,
            @RequestBody InventoryRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.INVENTORY_MANAGE);
        Long companyId = requireCompany(user).getId();
        InventoryItem item = inventoryRepository.findByIdAndCompanyId(id, companyId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Inventory item not found."));
        if (!isBlank(req.category())) item.setCategory(req.category().trim());
        if (req.itemSize() != null) {
            item.setItemSize(req.itemSize().trim());
            if (!isBlank(req.itemSize())) {
                item.setItemName((item.getCategory() + " " + req.itemSize().trim()).toUpperCase(java.util.Locale.ROOT));
            }
        }
        if (!isBlank(req.itemName()) && isBlank(req.itemSize())) {
            item.setItemName(req.itemName().trim().toUpperCase(java.util.Locale.ROOT));
        }
        assertNoDuplicateInventoryItem(companyId, item.getItemName(), item.getId());
        if (req.availableQty() != null && req.availableQty() >= 0) item.setAvailableQty(req.availableQty());
        if (req.unitWeightKg() != null && req.unitWeightKg() >= 0) item.setUnitWeightKg(req.unitWeightKg());
        if (req.dailyRate() != null) item.setDailyRate(req.dailyRate());
        if (req.unitValue() != null) item.setUnitValue(req.unitValue());
        if (req.runningLengthMode() != null) item.setRunningLengthMode(req.runningLengthMode());
        if (req.lengthMtr() != null) item.setLengthMtr(req.lengthMtr());
        if (req.description() != null) item.setDescription(req.description().trim());
        return ResponseEntity.ok(toInventoryDto(inventoryRepository.save(item)));
    }

    @DeleteMapping("/inventory/{id}")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteInventoryItem(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id,
            @RequestParam(defaultValue = "false") boolean force) {
        taskPermissionService.requireTask(user, TaskPermissionService.GODOWN_ITEM_DELETE);
        Long companyId = requireCompany(user).getId();
        InventoryItem item = inventoryRepository.findByIdAndCompanyId(id, companyId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Inventory item not found."));
        List<Challan> linkedChallans = challanRepository.findByCompanyIdAndInventoryItemId(companyId, id);
        List<VendorChallan> linkedVendorChallans = vendorChallanRepository.findByCompanyIdAndInventoryItemId(companyId, id);
        if (!force && (item.getIssuedQty() > 0 || !linkedChallans.isEmpty() || !linkedVendorChallans.isEmpty())) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "This item is linked to challans, vendor challans, or currently issued. Use Force Delete as Owner to remove it.");
        }
        if (force && user.getStaffUserId() != null) {
            taskPermissionService.requireTask(user, TaskPermissionService.OWNER_FORCE_DELETE);
        }
        stockTxRepository.deleteByCompanyIdAndInventoryItemId(companyId, id);
        vendorChallanRepository.deleteByCompanyIdAndInventoryItemId(companyId, id);
        if (!linkedChallans.isEmpty()) challanRepository.deleteAll(linkedChallans);
        dailyStockEntryRepository.deleteByCompanyIdAndInventoryItemId(companyId, id);
        productionRecordRepository.deleteByCompanyIdAndInventoryItemId(companyId, id);
        inventoryRepository.flush();
        inventoryRepository.delete(item);
        return ResponseEntity.ok(Map.of("message", "Item deleted."));
    }

    @DeleteMapping("/inventory/clear")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteAllInventoryItems(
            @AuthenticationPrincipal AppUser user,
            @RequestParam(defaultValue = "false") boolean force) {
        taskPermissionService.requireTask(user, TaskPermissionService.GODOWN_ITEM_DELETE);
        Long companyId = requireCompany(user).getId();
        List<InventoryItem> items = inventoryRepository.findByCompanyIdOrderByIdAsc(companyId);
        if (force) {
            if (user.getStaffUserId() != null) {
                taskPermissionService.requireTask(user, TaskPermissionService.OWNER_FORCE_DELETE);
            }
            int total = items.size();
            stockTxRepository.deleteByCompanyId(companyId);
            vendorChallanRepository.deleteByCompanyId(companyId);
            challanRepository.deleteByCompanyId(companyId);
            dailyStockEntryRepository.deleteByCompanyId(companyId);
            dailyStockMetaRepository.deleteByCompanyId(companyId);
            productionRecordRepository.deleteByCompanyId(companyId);
            inventoryRepository.flush();
            inventoryRepository.deleteByCompanyId(companyId);
            return ResponseEntity.ok(Map.of(
                    "message", "Deleted all " + total + " stock item(s) and their linked entries.",
                    "deleted", total,
                    "skipped", 0
            ));
        }

        List<Challan> allChallans = challanRepository.findByCompanyIdOrderByCreatedAtDesc(companyId);
        List<VendorChallan> allVendorChallans = vendorChallanRepository.findByCompanyIdOrderByCreatedAtDesc(companyId);
        java.util.Set<Long> blockedIds = new java.util.HashSet<>();
        for (Challan c : allChallans) {
            if (c.getInventoryItem() != null) blockedIds.add(c.getInventoryItem().getId());
        }
        for (VendorChallan vc : allVendorChallans) {
            if (vc.getInventoryItem() != null) blockedIds.add(vc.getInventoryItem().getId());
        }
        int deleted = 0;
        int skipped = 0;
        List<InventoryItem> toDelete = new ArrayList<>();
        for (InventoryItem item : items) {
            if (item.getIssuedQty() > 0 || blockedIds.contains(item.getId())) {
                skipped++;
            } else {
                Long itemId = item.getId();
                stockTxRepository.deleteByCompanyIdAndInventoryItemId(companyId, itemId);
                dailyStockEntryRepository.deleteByCompanyIdAndInventoryItemId(companyId, itemId);
                productionRecordRepository.deleteByCompanyIdAndInventoryItemId(companyId, itemId);
                toDelete.add(item);
                deleted++;
            }
        }
        inventoryRepository.flush();
        for (InventoryItem item : toDelete) {
            inventoryRepository.delete(item);
        }
        String msg = skipped > 0
                ? "Deleted " + deleted + " item(s). Skipped " + skipped + " item(s) linked to challans or currently issued."
                : "Deleted " + deleted + " stock item(s).";
        return ResponseEntity.ok(Map.of(
                "message", msg,
                "deleted", deleted,
                "skipped", skipped
        ));
    }

    @DeleteMapping("/inventory/reset-all-qty")
    @Transactional
    public ResponseEntity<Map<String, Object>> resetAllInventoryQuantities(
            @AuthenticationPrincipal AppUser user,
            @RequestParam(defaultValue = "false") boolean includeIssued) {
        taskPermissionService.requireTask(user, TaskPermissionService.GODOWN_QTY_DELETE);
        Long companyId = requireCompany(user).getId();
        List<InventoryItem> items = inventoryRepository.findByCompanyIdOrderByIdAsc(companyId);
        for (InventoryItem item : items) {
            item.setAvailableQty(0);
            item.setHiredQty(0);
            item.setLostQty(0);
            item.setScrappedQty(0);
            item.setSoldQty(0);
            if (includeIssued) {
                item.setIssuedQty(0);
            }
            inventoryRepository.save(item);
        }
        // Clear daily stock ledger entries so the Daily Godown Stock Sheet shows 0 qty while keeping every item intact
        dailyStockEntryRepository.deleteByCompanyId(companyId);
        dailyStockMetaRepository.deleteByCompanyId(companyId);
        inventoryRepository.flush();
        String msg = includeIssued
                ? "Reset all quantities (including Issued) to 0 for " + items.size() + " item(s). All items kept intact."
                : "Reset all Godown quantities to 0 for " + items.size() + " item(s). All items kept intact.";
        return ResponseEntity.ok(Map.of(
                "message", msg,
                "itemsReset", items.size()
        ));
    }

    @PostMapping("/inventory/{id}/delete-qty")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteSpecificItemQty(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id,
            @RequestBody Map<String, Object> body) {
        taskPermissionService.requireTask(user, TaskPermissionService.GODOWN_QTY_DELETE);
        ShutteringCompany company = requireCompany(user);
        Long companyId = company.getId();
        InventoryItem item = inventoryRepository.findByIdAndCompanyId(id, companyId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Inventory item not found."));

        String field = body != null && body.get("field") != null
                ? String.valueOf(body.get("field")).trim().toUpperCase()
                : "AVAILABLE";
        boolean resetToZero = body != null && Boolean.parseBoolean(String.valueOf(body.getOrDefault("resetToZero", "false")));
        int qty = 0;
        if (body != null && body.get("quantity") != null) {
            try {
                qty = Math.max(0, Integer.parseInt(String.valueOf(body.get("quantity")).trim()));
            } catch (NumberFormatException ignored) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Quantity must be a valid whole number.");
            }
        }
        if (!resetToZero && !"ALL".equals(field) && qty <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Enter a positive quantity to delete or click Zero Item.");
        }

        String actor = user != null ? user.getEmail() : "system";
        int prevAvail = item.getAvailableQty();
        String msg;

        if ("ALL".equals(field) || (resetToZero && "ALL".equals(field))) {
            boolean includeIssued = body != null && Boolean.parseBoolean(String.valueOf(body.getOrDefault("includeIssued", "false")));
            item.setAvailableQty(0);
            item.setHiredQty(0);
            item.setLostQty(0);
            item.setScrappedQty(0);
            item.setSoldQty(0);
            if (includeIssued) item.setIssuedQty(0);
            dailyStockEntryRepository.deleteByCompanyIdAndInventoryItemId(companyId, id);
            msg = "Reset all quantities to 0 for \"" + item.getItemName() + "\". Item kept intact.";
        } else {
            switch (field) {
                case "AVAILABLE" -> {
                    item.setAvailableQty(resetToZero ? 0 : Math.max(0, item.getAvailableQty() - qty));
                    int delta = prevAvail - item.getAvailableQty();
                    if (delta > 0) {
                        dailyGodownStockService.applyMovementDelta(company, item, LocalDate.now(), 0, 0, delta, actor, prevAvail);
                    }
                    msg = "Updated Available Qty for \"" + item.getItemName() + "\" to " + item.getAvailableQty() + ".";
                }
                case "HIRED" -> {
                    item.setHiredQty(resetToZero ? 0 : Math.max(0, item.getHiredQty() - qty));
                    msg = "Updated Hired Qty for \"" + item.getItemName() + "\" to " + item.getHiredQty() + ".";
                }
                case "LOST" -> {
                    item.setLostQty(resetToZero ? 0 : Math.max(0, item.getLostQty() - qty));
                    msg = "Updated Lost Qty for \"" + item.getItemName() + "\" to " + item.getLostQty() + ".";
                }
                case "SCRAP" -> {
                    item.setScrappedQty(resetToZero ? 0 : Math.max(0, item.getScrappedQty() - qty));
                    msg = "Updated Scrap Qty for \"" + item.getItemName() + "\" to " + item.getScrappedQty() + ".";
                }
                case "SOLD" -> {
                    item.setSoldQty(resetToZero ? 0 : Math.max(0, item.getSoldQty() - qty));
                    msg = "Updated Sold Qty for \"" + item.getItemName() + "\" to " + item.getSoldQty() + ".";
                }
                case "ISSUED" -> {
                    item.setIssuedQty(resetToZero ? 0 : Math.max(0, item.getIssuedQty() - qty));
                    msg = "Updated Issued Qty for \"" + item.getItemName() + "\" to " + item.getIssuedQty() + ".";
                }
                default -> throw new ApiException(HttpStatus.BAD_REQUEST, "Unknown quantity field: " + field);
            }
        }
        InventoryItem saved = inventoryRepository.save(item);
        return ResponseEntity.ok(Map.of(
                "message", msg,
                "item", toInventoryDto(saved)
        ));
    }

    @GetMapping("/inventory/{id}/history")
    public ResponseEntity<ItemHistoryResponseDto> getInventoryHistory(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id) {
        taskPermissionService.requireTask(user, TaskPermissionService.INVENTORY_VIEW);
        Long cid = requireCompany(user).getId();
        InventoryItem item = inventoryRepository.findByIdAndCompanyId(id, cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Inventory item not found."));

        List<ItemHistoryRowDto> rows = new ArrayList<>();
        long lostCount = 0;
        long purchaseCount = 0;
        long scrapCount = 0;

        for (StockTransaction t : stockTxRepository.findByCompanyIdOrderByCreatedAtDesc(cid)) {
            if (!t.getInventoryItem().getId().equals(id)) continue;
            String type = t.getType().toUpperCase();
            int inQ = ("PURCHASE".equals(type) || "HIRE_IN".equals(type) || "ADJUSTMENT".equals(type)) ? t.getQuantity() : 0;
            int outQ = ("SCRAP".equals(type) || "HIRE_RETURN".equals(type)) ? t.getQuantity() : 0;
            if ("PURCHASE".equals(type)) purchaseCount += t.getQuantity();
            if ("SCRAP".equals(type)) scrapCount += t.getQuantity();
            rows.add(new ItemHistoryRowDto(
                    "STK-" + t.getId(),
                    "STOCK",
                    type + (t.getVendor() != null ? " • " + t.getVendor().getName() : ""),
                    (t.getTransactionDateTime() != null ? t.getTransactionDateTime() : t.getCreatedAt()).toString(),
                    outQ,
                    inQ,
                    0,
                    t.getId()
            ));
        }

        for (Challan c : challanRepository.findByCompanyIdOrderByCreatedAtDesc(cid)) {
            if (!c.getInventoryItem().getId().equals(id)) continue;
            int outQ = (c.getType() == ChallanType.ISSUE || c.getType() == ChallanType.TRANSFER_OUT) ? c.getQuantity() : 0;
            int inQ = (c.getType() == ChallanType.RECEIVE || c.getType() == ChallanType.RECEIVE_EXCESS || c.getType() == ChallanType.TRANSFER_IN) ? c.getQuantity() : 0;
            int lostQ = (c.getType() == ChallanType.LOST) ? c.getQuantity() : 0;
            lostCount += lostQ;
            rows.add(new ItemHistoryRowDto(
                    "CHL-" + c.getId(),
                    "CHALLAN",
                    c.getChallanNumber() + " (" + c.getType().name() + ") • " + c.getSite().getSiteName(),
                    c.getCreatedAt().toString(),
                    outQ,
                    inQ,
                    lostQ,
                    c.getId()
            ));
        }

        rows.sort((a, b) -> b.dateTime().compareTo(a.dateTime()));
        return ResponseEntity.ok(new ItemHistoryResponseDto(toInventoryDto(item), rows, lostCount, purchaseCount, scrapCount));
    }

    @GetMapping("/stock-transactions")
    public ResponseEntity<List<StockTransactionDto>> listStockTransactions(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.INVENTORY_VIEW);
        Long cid = requireCompany(user).getId();
        return ResponseEntity.ok(stockTxRepository.findByCompanyIdOrderByCreatedAtDesc(cid).stream().map(this::toStockTxDto).toList());
    }

    @PostMapping("/stock-transactions")
    @Transactional
    public ResponseEntity<StockTransactionDto> createStockTransaction(
            @AuthenticationPrincipal AppUser user,
            @RequestBody StockTransactionRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.INVENTORY_MANAGE);
        ShutteringCompany company = requireCompany(user);
        Long cid = company.getId();
        int qty = req != null && req.quantity() != null ? req.quantity() : 0;
        if (req == null || req.inventoryItemId() == null || isBlank(req.type()) || qty <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Item, transaction type, and positive quantity are required.");
        }
        InventoryItem item = inventoryRepository.findByIdAndCompanyId(req.inventoryItemId(), cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Inventory item not found."));
        Vendor vendor = req.vendorId() != null
                ? vendorRepository.findByIdAndCompanyId(req.vendorId(), cid).orElse(null)
                : null;

        String type = req.type().trim().toUpperCase();
        int preAvailable = item.getAvailableQty();
        applyStockDelta(item, type, qty);

        BigDecimal rate = req.unitRate() != null ? req.unitRate() : BigDecimal.ZERO;
        BigDecimal total = rate.multiply(BigDecimal.valueOf(qty)).setScale(2, RoundingMode.HALF_UP);

        StockTransaction tx = StockTransaction.builder()
                .company(company)
                .inventoryItem(item)
                .vendor(vendor)
                .type(type)
                .quantity(qty)
                .unitRate(rate)
                .totalAmount(total)
                .billNo(nvl(req.billNo()))
                .notes(nvl(req.notes()))
                .transactionDate(req.transactionDate() != null ? req.transactionDate() : LocalDate.now())
                .transactionDateTime(java.time.Instant.now())
                .build();
        StockTransaction savedTx = stockTxRepository.save(tx);
        syncDailyStockForTx(company, item, type, qty, savedTx.getTransactionDate(), user != null ? user.getEmail() : "system", preAvailable);
        return ResponseEntity.status(HttpStatus.CREATED).body(toStockTxDto(savedTx));
    }

    @PostMapping("/stock-transactions/batch")
    @Transactional
    public ResponseEntity<List<StockTransactionDto>> createStockTransactionBatch(
            @AuthenticationPrincipal AppUser user,
            @RequestBody StockTransactionBatchRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.INVENTORY_MANAGE);
        ShutteringCompany company = requireCompany(user);
        Long cid = company.getId();
        if (req == null || req.items() == null || req.items().isEmpty() || isBlank(req.type())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Transaction type and at least one item are required.");
        }
        Vendor vendor = req.vendorId() != null
                ? vendorRepository.findByIdAndCompanyId(req.vendorId(), cid).orElse(null)
                : null;
        String type = req.type().trim().toUpperCase();
        LocalDate txDate = req.transactionDate() != null ? req.transactionDate() : LocalDate.now();
        java.time.Instant txDateTime = req.transactionDateTime() != null ? req.transactionDateTime() : java.time.Instant.now();

        int totalBatchQty = req.items().stream().mapToInt(l -> l.quantity() != null ? Math.max(0, l.quantity()) : 0).sum();
        BigDecimal invoiceVal = req.invoiceValue() != null ? req.invoiceValue() : BigDecimal.ZERO;

        List<StockTransactionDto> saved = new ArrayList<>();
        for (int i = 0; i < req.items().size(); i++) {
            StockTxLineRequest line = req.items().get(i);
            int qty = line.quantity() != null ? line.quantity() : 0;
            if (line.inventoryItemId() == null || qty <= 0) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Each stock entry requires a valid item and positive quantity.");
            }
            InventoryItem item = inventoryRepository.findByIdAndCompanyId(line.inventoryItemId(), cid)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Inventory item not found."));
            int preAvailable = item.getAvailableQty();
            applyStockDelta(item, type, qty);

            BigDecimal lineTotal = BigDecimal.ZERO;
            if (invoiceVal.compareTo(BigDecimal.ZERO) > 0 && totalBatchQty > 0) {
                lineTotal = invoiceVal.multiply(BigDecimal.valueOf(qty))
                        .divide(BigDecimal.valueOf(totalBatchQty), 2, RoundingMode.HALF_UP);
            }
            BigDecimal lineRate = qty > 0 && lineTotal.compareTo(BigDecimal.ZERO) > 0
                    ? lineTotal.divide(BigDecimal.valueOf(qty), 2, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO;

            StockTransaction tx = StockTransaction.builder()
                    .company(company)
                    .inventoryItem(item)
                    .vendor(vendor)
                    .type(type)
                    .quantity(qty)
                    .unitRate(lineRate)
                    .totalAmount(lineTotal)
                    .billNo(nvl(req.invoiceNo()))
                    .notes(nvl(req.notes()))
                    .transactionDate(txDate)
                    .transactionDateTime(txDateTime)
                    .build();
            StockTransaction savedTx = stockTxRepository.save(tx);
            syncDailyStockForTx(company, item, type, qty, txDate, user != null ? user.getEmail() : "system", preAvailable);
            saved.add(toStockTxDto(savedTx));
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @DeleteMapping("/stock-transactions/{id}")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteStockTransaction(@AuthenticationPrincipal AppUser user, @PathVariable Long id) {
        taskPermissionService.requireTask(user, TaskPermissionService.INVENTORY_MANAGE);
        Long cid = requireCompany(user).getId();
        StockTransaction tx = stockTxRepository.findByIdAndCompanyId(id, cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Stock transaction not found."));
        InventoryItem item = tx.getInventoryItem();
        String type = tx.getType().toUpperCase();
        int q = tx.getQuantity();
        if ("PURCHASE".equals(type) || "ADJUSTMENT".equals(type)) {
            item.setAvailableQty(Math.max(0, item.getAvailableQty() - q));
        } else if ("HIRE_IN".equals(type)) {
            item.setAvailableQty(Math.max(0, item.getAvailableQty() - q));
            item.setHiredQty(Math.max(0, item.getHiredQty() - q));
        } else if ("SCRAP".equals(type)) {
            item.setAvailableQty(item.getAvailableQty() + q);
            item.setScrappedQty(Math.max(0, item.getScrappedQty() - q));
        } else if ("HIRE_RETURN".equals(type)) {
            item.setAvailableQty(item.getAvailableQty() + q);
            item.setHiredQty(item.getHiredQty() + q);
        }
        inventoryRepository.save(item);
        stockTxRepository.delete(tx);
        return ResponseEntity.ok(Map.of("message", "Stock transaction deleted."));
    }

    @DeleteMapping("/stock-transactions/clear")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteAllStockTransactions(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.INVENTORY_MANAGE);
        Long cid = requireCompany(user).getId();
        List<StockTransaction> all = stockTxRepository.findByCompanyIdOrderByCreatedAtDesc(cid);
        int count = all.size();
        stockTxRepository.deleteByCompanyId(cid);
        return ResponseEntity.ok(Map.of("message", "Deleted " + count + " stock transaction(s)."));
    }

    // --- Challans (Issue / Receive / Receive Excess / Lost / Site-to-Site Transfer) ---

    @GetMapping("/challans")
    public ResponseEntity<List<ChallanDto>> listChallans(
            @AuthenticationPrincipal AppUser user,
            @RequestParam(required = false) String type) {
        taskPermissionService.requireTask(user, TaskPermissionService.CHALLANS_VIEW);
        Long companyId = requireCompany(user).getId();
        return ResponseEntity.ok(
                challanRepository.findByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                        .filter(c -> isBlank(type) || type.equalsIgnoreCase("ALL") || c.getType().name().equalsIgnoreCase(type))
                        .map(this::toChallanDto)
                        .toList()
        );
    }

    @PostMapping("/challans")
    @Transactional
    public ResponseEntity<ChallanDto> createChallan(@AuthenticationPrincipal AppUser user, @RequestBody ChallanRequest req) {
        ShutteringCompany company = requireCompany(user);
        Long companyId = company.getId();
        if (req == null || req.siteId() == null || req.inventoryItemId() == null || req.quantity() <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Site, inventory item, and positive quantity are required.");
        }

        SiteAccount site = siteRepository.findByIdAndCompanyId(req.siteId(), companyId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Site not found."));
        InventoryItem item = inventoryRepository.findByIdAndCompanyId(req.inventoryItemId(), companyId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Inventory item not found."));

        ChallanType type;
        try {
            type = ChallanType.valueOf(req.type().trim().toUpperCase());
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Challan type must be ISSUE, RECEIVE, RECEIVE_EXCESS, or LOST.");
        }
        requireChallanTask(user, type);

        String challanNumber = !isBlank(req.challanNumber())
                ? req.challanNumber().trim()
                : generateChallanNumber(company, type);
        Challan saved = applyChallanLine(
                company, site, item, type, req.quantity(), 0,
                req.ratePerDay(), req.transportCharge(), req.damagedCharge(), req.advanceOrDeposit(),
                null, req.vehicleNo(), req.transporterName(), req.timeSlot(), req.notes(), req.challanDate(),
                challanNumber
        );
        saved.setDriverMobile(nvl(req.driverMobile()));
        saved.setEwayBillNo(nvl(req.ewayBillNo()));
        saved.setHsnCode(!isBlank(req.hsnCode()) ? req.hsnCode().trim() : "730890");
        saved.setEstimateValue(req.estimateValue());
        saved.setEstimateWeight(req.estimateWeight());
        saved.setPlaceOfSupplyName(nvl(req.placeOfSupplyName()));
        saved.setPlaceOfSupplyAddress(nvl(req.placeOfSupplyAddress()));
        saved.setPlaceOfSupplyStateCode(nvl(req.placeOfSupplyStateCode()));
        saved.setPlaceOfSupplyGstin(nvl(req.placeOfSupplyGstin()));
        saved = challanRepository.save(saved);
        if (req.advanceOrDeposit() != null && req.advanceOrDeposit().compareTo(BigDecimal.ZERO) > 0) {
            recordAdvancePayment(company, site, req.advanceOrDeposit(), req.challanDate(), challanNumber);
        }
        vehicleDriverService.upsert(company, saved.getVehicleNo(), saved.getTransporterName(), saved.getDriverMobile());
        masterSheetSyncService.syncChallanEntry(
                company, saved.getType(), saved.getChallanNumber(), saved.getChallanDate(),
                site.getPartyName(), saved.getEstimateWeight(), saved.getTransportCharge(),
                saved.getVehicleNo(), saved.getTransporterName(), saved.getDriverMobile(),
                saved.getNotes(), null, null);
        return ResponseEntity.status(HttpStatus.CREATED).body(toChallanDto(saved));
    }

    @PostMapping("/challans/batch")
    @Transactional
    public ResponseEntity<List<ChallanDto>> createChallanBatch(
            @AuthenticationPrincipal AppUser user,
            @RequestBody ChallanBatchRequest req) {
        ShutteringCompany company = requireCompany(user);
        Long companyId = company.getId();
        if (req == null || req.siteId() == null || req.items() == null || req.items().isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Site and at least one item are required.");
        }
        SiteAccount site = siteRepository.findByIdAndCompanyId(req.siteId(), companyId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Site not found."));

        ChallanType baseType;
        try {
            baseType = ChallanType.valueOf(req.type().trim().toUpperCase());
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Challan type must be ISSUE, RECEIVE, RECEIVE_EXCESS, or LOST.");
        }
        requireChallanTask(user, baseType);

        String sharedChallanNo = !isBlank(req.challanNumber())
                ? req.challanNumber().trim()
                : generateChallanNumber(company, baseType);
        List<ChallanDto> saved = new ArrayList<>();
        BigDecimal advanceOrDeposit = req.advanceOrDeposit() != null ? req.advanceOrDeposit() : BigDecimal.ZERO;
        BigDecimal cartage = req.transportCharge() != null ? req.transportCharge() : BigDecimal.ZERO;
        String driverMobile = nvl(req.driverMobile());
        String ewayBillNo = nvl(req.ewayBillNo());
        String hsnCode = !isBlank(req.hsnCode()) ? req.hsnCode().trim() : "730890";
        String posName = nvl(req.placeOfSupplyName());
        String posAddr = nvl(req.placeOfSupplyAddress());
        String posState = nvl(req.placeOfSupplyStateCode());
        String posGstin = nvl(req.placeOfSupplyGstin());

        for (int i = 0; i < req.items().size(); i++) {
            ChallanLineRequest line = req.items().get(i);
            int mainQty = line.quantity() != null ? line.quantity() : 0;
            if (line.inventoryItemId() == null || mainQty <= 0) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Each line item must have a valid item and positive quantity.");
            }
            InventoryItem item = inventoryRepository.findByIdAndCompanyId(line.inventoryItemId(), companyId)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Inventory item not found."));

            int excessQty = line.excessQuantity() != null ? Math.max(0, line.excessQuantity()) : 0;
            BigDecimal lineAdv = i == 0 ? advanceOrDeposit : BigDecimal.ZERO;
            BigDecimal lineCartage = i == 0 ? cartage : BigDecimal.ZERO;
            BigDecimal lineEstVal = req.estimateValue();
            Double lineEstWt = req.estimateWeight();

            if (baseType == ChallanType.RECEIVE && excessQty > 0) {
                Challan rec = applyChallanLine(
                        company, site, item, ChallanType.RECEIVE, mainQty, excessQty,
                        line.ratePerDay(), lineCartage, BigDecimal.ZERO, lineAdv, null,
                        req.vehicleNo(), req.transporterName(), req.timeSlot(), req.notes(), req.challanDate(),
                        sharedChallanNo
                );
                rec.setDriverMobile(driverMobile);
                rec.setEwayBillNo(ewayBillNo);
                rec.setHsnCode(hsnCode);
                rec.setEstimateValue(lineEstVal);
                rec.setEstimateWeight(lineEstWt);
                rec.setPlaceOfSupplyName(posName);
                rec.setPlaceOfSupplyAddress(posAddr);
                rec.setPlaceOfSupplyStateCode(posState);
                rec.setPlaceOfSupplyGstin(posGstin);
                saved.add(toChallanDto(challanRepository.save(rec)));
                Challan exc = applyChallanLine(
                        company, site, item, ChallanType.RECEIVE_EXCESS, excessQty, 0,
                        line.ratePerDay(), BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, null,
                        req.vehicleNo(), req.transporterName(), req.timeSlot(), "Excess qty from " + sharedChallanNo, req.challanDate(),
                        sharedChallanNo + "-EX"
                );
                exc.setDriverMobile(driverMobile);
                exc.setEwayBillNo(ewayBillNo);
                exc.setHsnCode(hsnCode);
                exc.setPlaceOfSupplyName(posName);
                exc.setPlaceOfSupplyAddress(posAddr);
                exc.setPlaceOfSupplyStateCode(posState);
                exc.setPlaceOfSupplyGstin(posGstin);
                saved.add(toChallanDto(challanRepository.save(exc)));
            } else {
                Challan rec = applyChallanLine(
                        company, site, item, baseType, mainQty, excessQty,
                        line.ratePerDay(), lineCartage, line.totalCost(), lineAdv, null,
                        req.vehicleNo(), req.transporterName(), req.timeSlot(), req.notes(), req.challanDate(),
                        sharedChallanNo
                );
                rec.setDriverMobile(driverMobile);
                rec.setEwayBillNo(ewayBillNo);
                rec.setHsnCode(hsnCode);
                rec.setEstimateValue(lineEstVal);
                rec.setEstimateWeight(lineEstWt);
                rec.setPlaceOfSupplyName(posName);
                rec.setPlaceOfSupplyAddress(posAddr);
                rec.setPlaceOfSupplyStateCode(posState);
                rec.setPlaceOfSupplyGstin(posGstin);
                saved.add(toChallanDto(challanRepository.save(rec)));
            }
        }

        if (advanceOrDeposit.compareTo(BigDecimal.ZERO) > 0) {
            recordAdvancePayment(company, site, advanceOrDeposit, req.challanDate(), sharedChallanNo);
        }
        try {
            vehicleDriverService.upsert(company, req.vehicleNo(), req.transporterName(), driverMobile);
        } catch (Exception ignored) {}
        try {
            masterSheetSyncService.syncChallanEntry(
                    company, baseType, sharedChallanNo, req.challanDate(),
                    site.getPartyName(), req.estimateWeight(), cartage,
                    req.vehicleNo(), req.transporterName(), driverMobile,
                    req.notes(), null, null);
        } catch (Exception ignored) {}

        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @PutMapping("/challans/{id}")
    @Transactional
    public ResponseEntity<ChallanDto> updateChallan(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id,
            @RequestBody ChallanRequest req) {
        ShutteringCompany company = requireCompany(user);
        Long companyId = company.getId();
        Challan existing = challanRepository.findByIdAndCompanyId(id, companyId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Challan not found."));
        requireChallanTask(user, existing.getType());

        InventoryItem item = existing.getInventoryItem();
        SiteAccount site = existing.getSite();
        ChallanType type = existing.getType();
        int oldQty = existing.getQuantity();
        int newQty = req.quantity() > 0 ? req.quantity() : oldQty;
        LocalDate oldDate = existing.getChallanDate() != null ? existing.getChallanDate() : LocalDate.now();
        LocalDate newDate = req.challanDate() != null ? req.challanDate() : oldDate;
        BigDecimal oldDmg = existing.getDamagedCharge() != null ? existing.getDamagedCharge() : BigDecimal.ZERO;
        BigDecimal newDmg = req.damagedCharge() != null ? req.damagedCharge() : oldDmg;

        // 1. Reverse old stock impact
        if (item != null && oldQty > 0) {
            int preAvail = item.getAvailableQty();
            if (type == ChallanType.ISSUE) {
                item.setAvailableQty(item.getAvailableQty() + oldQty);
                item.setIssuedQty(Math.max(0, item.getIssuedQty() - oldQty));
                dailyGodownStockService.applyMovementDelta(company, item, oldDate, 0, 0, -oldQty, "edit:" + existing.getChallanNumber(), preAvail);
            } else if (type == ChallanType.RECEIVE) {
                item.setAvailableQty(Math.max(0, item.getAvailableQty() - oldQty));
                item.setIssuedQty(item.getIssuedQty() + oldQty);
                dailyGodownStockService.applyMovementDelta(company, item, oldDate, -oldQty, 0, 0, "edit:" + existing.getChallanNumber(), preAvail);
            } else if (type == ChallanType.RECEIVE_EXCESS) {
                item.setAvailableQty(Math.max(0, item.getAvailableQty() - oldQty));
                dailyGodownStockService.applyMovementDelta(company, item, oldDate, -oldQty, 0, 0, "edit:" + existing.getChallanNumber(), preAvail);
            } else if (type == ChallanType.LOST) {
                item.setIssuedQty(item.getIssuedQty() + oldQty);
                item.setLostQty(Math.max(0, item.getLostQty() - oldQty));
                if (site != null && oldDmg.compareTo(BigDecimal.ZERO) > 0) {
                    site.setBalanceDue((site.getBalanceDue() != null ? site.getBalanceDue() : BigDecimal.ZERO).subtract(oldDmg).max(BigDecimal.ZERO));
                }
            }
        }

        // 2. Apply updated stock impact
        if (item != null && newQty > 0) {
            int preAvail = item.getAvailableQty();
            if (type == ChallanType.ISSUE) {
                if (item.getAvailableQty() < newQty) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Insufficient godown stock for " + item.getItemName() + ". Available: " + item.getAvailableQty());
                }
                item.setAvailableQty(item.getAvailableQty() - newQty);
                item.setIssuedQty(item.getIssuedQty() + newQty);
                dailyGodownStockService.applyMovementDelta(company, item, newDate, 0, 0, newQty, "edit:" + existing.getChallanNumber(), preAvail);
            } else if (type == ChallanType.RECEIVE) {
                item.setIssuedQty(Math.max(0, item.getIssuedQty() - newQty));
                item.setAvailableQty(item.getAvailableQty() + newQty);
                dailyGodownStockService.applyMovementDelta(company, item, newDate, newQty, 0, 0, "edit:" + existing.getChallanNumber(), preAvail);
            } else if (type == ChallanType.RECEIVE_EXCESS) {
                item.setAvailableQty(item.getAvailableQty() + newQty);
                dailyGodownStockService.applyMovementDelta(company, item, newDate, newQty, 0, 0, "edit:" + existing.getChallanNumber(), preAvail);
            } else if (type == ChallanType.LOST) {
                item.setIssuedQty(Math.max(0, item.getIssuedQty() - newQty));
                item.setLostQty(item.getLostQty() + newQty);
                if (site != null && newDmg.compareTo(BigDecimal.ZERO) > 0) {
                    site.setBalanceDue((site.getBalanceDue() != null ? site.getBalanceDue() : BigDecimal.ZERO).add(newDmg));
                }
            }
            inventoryRepository.save(item);
        }

        // 3. Update challan metadata
        String oldChallanNo = existing.getChallanNumber();
        if (!isBlank(req.challanNumber())) existing.setChallanNumber(req.challanNumber().trim());
        existing.setQuantity(newQty);
        existing.setChallanDate(newDate);
        if (req.ratePerDay() != null) existing.setRatePerDay(req.ratePerDay());
        if (req.transportCharge() != null) existing.setTransportCharge(req.transportCharge());
        if (req.damagedCharge() != null) existing.setDamagedCharge(newDmg);
        if (req.vehicleNo() != null) existing.setVehicleNo(req.vehicleNo().trim());
        if (req.transporterName() != null) existing.setTransporterName(req.transporterName().trim());
        if (req.driverMobile() != null) existing.setDriverMobile(req.driverMobile().trim());
        if (req.ewayBillNo() != null) existing.setEwayBillNo(req.ewayBillNo().trim());
        if (!isBlank(req.hsnCode())) existing.setHsnCode(req.hsnCode().trim());
        if (req.estimateValue() != null) existing.setEstimateValue(req.estimateValue());
        if (req.estimateWeight() != null) existing.setEstimateWeight(req.estimateWeight());
        if (req.placeOfSupplyName() != null) existing.setPlaceOfSupplyName(req.placeOfSupplyName().trim());
        if (req.placeOfSupplyAddress() != null) existing.setPlaceOfSupplyAddress(req.placeOfSupplyAddress().trim());
        if (req.placeOfSupplyStateCode() != null) existing.setPlaceOfSupplyStateCode(req.placeOfSupplyStateCode().trim());
        if (req.placeOfSupplyGstin() != null) existing.setPlaceOfSupplyGstin(req.placeOfSupplyGstin().trim());
        if (req.timeSlot() != null) existing.setTimeSlot(req.timeSlot().trim());
        if (req.notes() != null) existing.setNotes(req.notes().trim());
        if (site != null) siteRepository.save(site);
        vehicleDriverService.upsert(company, existing.getVehicleNo(), existing.getTransporterName(), existing.getDriverMobile());
        masterSheetSyncService.syncChallanEntry(
                company, existing.getType(), existing.getChallanNumber(), existing.getChallanDate(),
                site != null ? site.getPartyName() : "", existing.getEstimateWeight(), existing.getTransportCharge(),
                existing.getVehicleNo(), existing.getTransporterName(), existing.getDriverMobile(),
                existing.getNotes(), oldChallanNo, oldDate);

        return ResponseEntity.ok(toChallanDto(challanRepository.save(existing)));
    }

    @DeleteMapping("/challans/{id}")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteChallan(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id) {
        ShutteringCompany company = requireCompany(user);
        Long companyId = company.getId();
        Challan existing = challanRepository.findByIdAndCompanyId(id, companyId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Challan not found."));
        requireChallanTask(user, existing.getType());
        reverseChallanStock(company, existing);
        challanRepository.delete(existing);
        return ResponseEntity.ok(Map.of("message", "Challan entry deleted and stock restored."));
    }

    @DeleteMapping("/challans/group")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteChallanGroup(
            @AuthenticationPrincipal AppUser user,
            @RequestParam String challanNumber,
            @RequestParam Long siteId) {
        ShutteringCompany company = requireCompany(user);
        Long companyId = company.getId();
        List<Challan> matching = challanRepository.findByCompanyIdAndSiteIdOrderByCreatedAtDesc(companyId, siteId).stream()
                .filter(c -> challanNumber.equals(c.getChallanNumber()))
                .toList();
        if (matching.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Challan group not found.");
        }
        for (Challan c : matching) {
            requireChallanTask(user, c.getType());
        }
        for (Challan c : matching) {
            reverseChallanStock(company, c);
            challanRepository.delete(c);
        }
        return ResponseEntity.ok(Map.of("message", "Challan deleted (" + matching.size() + " item line(s)) and stock restored."));
    }

    @PostMapping("/challans/transfer-type")
    @Transactional
    public ResponseEntity<Map<String, Object>> transferChallanType(
            @AuthenticationPrincipal AppUser user,
            @RequestBody ChallanTransferTypeRequest req) {
        ShutteringCompany company = requireCompany(user);
        Long companyId = company.getId();
        if (req == null || isBlank(req.sourceChallanNumber()) || req.siteId() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Challan number and site are required.");
        }
        ChallanType srcType;
        ChallanType tgtType;
        try {
            srcType = ChallanType.valueOf(nvl(req.sourceType()).trim().toUpperCase());
            tgtType = ChallanType.valueOf(nvl(req.targetType()).trim().toUpperCase());
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid source or target challan type. Use ISSUE or RECEIVE.");
        }
        if (!((srcType == ChallanType.ISSUE && tgtType == ChallanType.RECEIVE)
                || (srcType == ChallanType.RECEIVE && tgtType == ChallanType.ISSUE))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Transfer is supported between ISSUE and RECEIVE challans only.");
        }
        requireChallanTask(user, srcType);
        requireChallanTask(user, tgtType);

        String srcNo = req.sourceChallanNumber().trim();
        List<Challan> matching = challanRepository.findByCompanyIdAndSiteIdOrderByCreatedAtDesc(companyId, req.siteId()).stream()
                .filter(c -> srcNo.equals(c.getChallanNumber()) && c.getType() == srcType)
                .toList();
        if (matching.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Source challan " + srcNo + " not found.");
        }

        SiteAccount site = matching.get(0).getSite();
        String targetNo = !isBlank(req.newChallanNumber()) ? req.newChallanNumber().trim() : null;
        if (targetNo == null) {
            String prefix = tgtType == ChallanType.RECEIVE ? "RH-" : "IH-";
            Set<String> existingNos = new HashSet<>();
            for (Challan c : challanRepository.findByCompanyIdOrderByCreatedAtDesc(companyId)) {
                if (c.getChallanNumber() != null && !c.getChallanNumber().isBlank()) {
                    existingNos.add(c.getChallanNumber().trim());
                }
            }
            int seq = 1;
            while (existingNos.contains(String.format("%s%03d", prefix, seq))) {
                seq++;
            }
            targetNo = String.format("%s%03d", prefix, seq);
        }

        LocalDate challanDate = matching.get(0).getChallanDate() != null ? matching.get(0).getChallanDate() : LocalDate.now();
        BigDecimal totalCartage = BigDecimal.ZERO;
        Double estWeight = null;
        String vehicleNo = null;
        String driverName = null;
        String driverMobile = null;
        String notes = null;

        // Snapshot metadata & reverse + remove old challan lines first
        List<Challan> newEntities = new ArrayList<>(matching.size());
        for (Challan oldLine : matching) {
            if (oldLine.getTransportCharge() != null) {
                totalCartage = totalCartage.add(oldLine.getTransportCharge());
            }
            if (estWeight == null && oldLine.getEstimateWeight() != null && oldLine.getEstimateWeight() > 0) {
                estWeight = oldLine.getEstimateWeight();
            }
            if (isBlank(vehicleNo) && !isBlank(oldLine.getVehicleNo())) vehicleNo = oldLine.getVehicleNo();
            if (isBlank(driverName) && !isBlank(oldLine.getTransporterName())) driverName = oldLine.getTransporterName();
            if (isBlank(driverMobile) && !isBlank(oldLine.getDriverMobile())) driverMobile = oldLine.getDriverMobile();
            if (isBlank(notes) && !isBlank(oldLine.getNotes())) notes = oldLine.getNotes();

            Challan replacement = Challan.builder()
                    .company(company)
                    .site(site)
                    .inventoryItem(oldLine.getInventoryItem())
                    .challanNumber(targetNo)
                    .type(tgtType)
                    .quantity(oldLine.getQuantity())
                    .excessQuantity(0)
                    .ratePerDay(oldLine.getRatePerDay() != null ? oldLine.getRatePerDay() : BigDecimal.ZERO)
                    .transportCharge(oldLine.getTransportCharge() != null ? oldLine.getTransportCharge() : BigDecimal.ZERO)
                    .damagedCharge(BigDecimal.ZERO)
                    .advanceOrDeposit(oldLine.getAdvanceOrDeposit() != null ? oldLine.getAdvanceOrDeposit() : BigDecimal.ZERO)
                    .vehicleNo(oldLine.getVehicleNo())
                    .transporterName(oldLine.getTransporterName())
                    .driverMobile(oldLine.getDriverMobile())
                    .ewayBillNo(oldLine.getEwayBillNo())
                    .hsnCode(oldLine.getHsnCode())
                    .estimateValue(oldLine.getEstimateValue())
                    .estimateWeight(oldLine.getEstimateWeight())
                    .timeSlot(oldLine.getTimeSlot())
                    .notes(oldLine.getNotes())
                    .challanDate(oldLine.getChallanDate() != null ? oldLine.getChallanDate() : LocalDate.now())
                    .placeOfSupplyName(oldLine.getPlaceOfSupplyName())
                    .placeOfSupplyAddress(oldLine.getPlaceOfSupplyAddress())
                    .placeOfSupplyStateCode(oldLine.getPlaceOfSupplyStateCode())
                    .placeOfSupplyGstin(oldLine.getPlaceOfSupplyGstin())
                    .build();
            newEntities.add(replacement);

            reverseChallanStock(company, oldLine);
            challanRepository.delete(oldLine);
        }

        // Apply new challan type stock & daily godown delta safely (never crash on clamped stock when fixing entry type)
        List<ChallanDto> savedDtos = new ArrayList<>(newEntities.size());
        for (Challan c : newEntities) {
            InventoryItem item = c.getInventoryItem();
            int qty = c.getQuantity();
            LocalDate dt = c.getChallanDate() != null ? c.getChallanDate() : LocalDate.now();
            if (item != null && qty > 0) {
                int preAvail = item.getAvailableQty();
                if (tgtType == ChallanType.ISSUE) {
                    item.setAvailableQty(Math.max(0, item.getAvailableQty() - qty));
                    item.setIssuedQty(item.getIssuedQty() + qty);
                    dailyGodownStockService.applyMovementDelta(company, item, dt, 0, 0, qty, "transfer:" + srcNo + "->" + targetNo, preAvail);
                } else {
                    item.setIssuedQty(Math.max(0, item.getIssuedQty() - qty));
                    item.setAvailableQty(item.getAvailableQty() + qty);
                    dailyGodownStockService.applyMovementDelta(company, item, dt, qty, 0, 0, "transfer:" + srcNo + "->" + targetNo, preAvail);
                }
                inventoryRepository.save(item);
            }
            savedDtos.add(toChallanDto(challanRepository.save(c)));
        }

        if (site != null) {
            site.setUpdatedAt(java.time.Instant.now());
            site.setLastActivityAt(java.time.Instant.now());
            siteRepository.save(site);
        }

        masterSheetSyncService.deleteChallanEntry(companyId, srcType, srcNo, challanDate);
        masterSheetSyncService.syncChallanEntry(
                company, tgtType, targetNo, challanDate,
                site != null ? site.getPartyName() : "", estWeight, totalCartage,
                vehicleNo, driverName, driverMobile, notes, null, null);

        String targetLabel = tgtType == ChallanType.RECEIVE ? "Receive Challan" : "Issue Challan";
        return ResponseEntity.ok(Map.of(
                "message", "Transferred " + srcNo + " → " + targetNo + " (" + targetLabel + ", " + savedDtos.size() + " item line(s)).",
                "sourceChallanNumber", srcNo,
                "newChallanNumber", targetNo,
                "sourceType", srcType.name(),
                "targetType", tgtType.name(),
                "count", savedDtos.size(),
                "challans", savedDtos
        ));
    }

    @DeleteMapping("/challans/clear")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteAllChallans(
            @AuthenticationPrincipal AppUser user,
            @RequestParam(defaultValue = "ALL") String mode) {
        ShutteringCompany company = requireCompany(user);
        Long companyId = company.getId();
        String m = mode.trim().toUpperCase();
        List<Challan> matching = challanRepository.findByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                .filter(c -> {
                    ChallanType t = c.getType();
                    boolean isOut = t == ChallanType.ISSUE || t == ChallanType.TRANSFER_OUT || t == ChallanType.LOST;
                    boolean isIn = t == ChallanType.RECEIVE || t == ChallanType.RECEIVE_EXCESS || t == ChallanType.TRANSFER_IN;
                    if ("OUT".equals(m)) return isOut;
                    if ("IN".equals(m)) return isIn;
                    return true;
                })
                .toList();
        for (Challan c : matching) {
            requireChallanTask(user, c.getType());
        }
        for (Challan c : matching) {
            reverseChallanStock(company, c);
            challanRepository.delete(c);
        }
        return ResponseEntity.ok(Map.of("message", "Deleted " + matching.size() + " challan line(s) and restored stock."));
    }

    private void reverseChallanStock(ShutteringCompany company, Challan c) {
        InventoryItem item = c.getInventoryItem();
        SiteAccount site = c.getSite();
        ChallanType type = c.getType();
        int qty = c.getQuantity();
        LocalDate date = c.getChallanDate() != null ? c.getChallanDate() : LocalDate.now();
        if (item != null && qty > 0) {
            int preAvail = item.getAvailableQty();
            if (type == ChallanType.ISSUE) {
                item.setAvailableQty(item.getAvailableQty() + qty);
                item.setIssuedQty(Math.max(0, item.getIssuedQty() - qty));
                dailyGodownStockService.applyMovementDelta(company, item, date, 0, 0, -qty, "delete:" + c.getChallanNumber(), preAvail);
            } else if (type == ChallanType.RECEIVE) {
                item.setAvailableQty(Math.max(0, item.getAvailableQty() - qty));
                item.setIssuedQty(item.getIssuedQty() + qty);
                dailyGodownStockService.applyMovementDelta(company, item, date, -qty, 0, 0, "delete:" + c.getChallanNumber(), preAvail);
            } else if (type == ChallanType.RECEIVE_EXCESS) {
                item.setAvailableQty(Math.max(0, item.getAvailableQty() - qty));
                dailyGodownStockService.applyMovementDelta(company, item, date, -qty, 0, 0, "delete:" + c.getChallanNumber(), preAvail);
            } else if (type == ChallanType.LOST) {
                item.setIssuedQty(item.getIssuedQty() + qty);
                item.setLostQty(Math.max(0, item.getLostQty() - qty));
                BigDecimal dmg = c.getDamagedCharge() != null ? c.getDamagedCharge() : BigDecimal.ZERO;
                if (site != null && dmg.compareTo(BigDecimal.ZERO) > 0) {
                    site.setBalanceDue((site.getBalanceDue() != null ? site.getBalanceDue() : BigDecimal.ZERO).subtract(dmg).max(BigDecimal.ZERO));
                    siteRepository.save(site);
                }
            } else if (type == ChallanType.TRANSFER_OUT) {
                item.setIssuedQty(item.getIssuedQty() + qty);
            } else if (type == ChallanType.TRANSFER_IN) {
                item.setIssuedQty(Math.max(0, item.getIssuedQty() - qty));
            }
            inventoryRepository.save(item);
        }
    }

    @PostMapping("/site-transfer/batch")
    @Transactional
    public ResponseEntity<List<ChallanDto>> siteToSiteTransferBatch(
            @AuthenticationPrincipal AppUser user,
            @RequestBody SiteTransferBatchRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.SITE_TRANSFER);
        ShutteringCompany company = requireCompany(user);
        Long cid = company.getId();
        if (req == null || req.fromSiteId() == null || req.toSiteId() == null || req.items() == null || req.items().isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Source site, destination site, and at least one item are required.");
        }
        if (req.fromSiteId().equals(req.toSiteId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Source and destination sites must be different.");
        }
        SiteAccount fromSite = siteRepository.findByIdAndCompanyId(req.fromSiteId(), cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Source site not found."));
        SiteAccount toSite = siteRepository.findByIdAndCompanyId(req.toSiteId(), cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Destination site not found."));

        long count = challanRepository.countByCompanyId(cid) + 1;
        LocalDate date = req.transferDate() != null ? req.transferDate() : LocalDate.now();
        String ref = "TR-" + String.format("%04d", count);
        BigDecimal adv = req.advanceOrDeposit() != null ? req.advanceOrDeposit() : BigDecimal.ZERO;

        List<ChallanDto> saved = new ArrayList<>();
        for (int i = 0; i < req.items().size(); i++) {
            ChallanLineRequest line = req.items().get(i);
            int qty = line.quantity() != null ? line.quantity() : 0;
            if (line.inventoryItemId() == null || qty <= 0) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Each line item must have a valid item and positive quantity.");
            }
            InventoryItem item = inventoryRepository.findByIdAndCompanyId(line.inventoryItemId(), cid)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Inventory item not found."));
            int pending = computeSitePendingForItem(cid, fromSite.getId(), item.getId());
            if (qty > pending) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Transfer qty (" + qty + ") for " + item.getItemName() + " exceeds pending on source site (" + pending + ").");
            }
            BigDecimal rate = line.ratePerDay() != null ? line.ratePerDay() : item.getDailyRate();
            BigDecimal lineAdv = i == 0 ? adv : BigDecimal.ZERO;

            Challan outChallan = challanRepository.save(Challan.builder()
                    .company(company)
                    .site(fromSite)
                    .inventoryItem(item)
                    .challanNumber(ref + "-OUT")
                    .type(ChallanType.TRANSFER_OUT)
                    .quantity(qty)
                    .ratePerDay(rate)
                    .advanceOrDeposit(lineAdv)
                    .targetSiteName(toSite.getSiteName())
                    .vehicleNo(nvl(req.vehicleNo()))
                    .transporterName(nvl(req.transporterName()))
                    .timeSlot(nvl(req.timeSlot()))
                    .notes(nvl(req.notes()))
                    .challanDate(date)
                    .build());

            Challan inChallan = challanRepository.save(Challan.builder()
                    .company(company)
                    .site(toSite)
                    .inventoryItem(item)
                    .challanNumber(ref + "-IN")
                    .type(ChallanType.TRANSFER_IN)
                    .quantity(qty)
                    .ratePerDay(rate)
                    .targetSiteName(fromSite.getSiteName())
                    .vehicleNo(nvl(req.vehicleNo()))
                    .transporterName(nvl(req.transporterName()))
                    .timeSlot(nvl(req.timeSlot()))
                    .notes(nvl(req.notes()))
                    .challanDate(date)
                    .build());

            saved.add(toChallanDto(outChallan));
            saved.add(toChallanDto(inChallan));
        }

        fromSite.setLastActivityAt(java.time.Instant.now());
        toSite.setLastActivityAt(java.time.Instant.now());
        siteRepository.save(fromSite);
        siteRepository.save(toSite);
        if (adv.compareTo(BigDecimal.ZERO) > 0) {
            recordAdvancePayment(company, toSite, adv, date, ref);
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @PostMapping("/site-transfer")
    @Transactional
    public ResponseEntity<List<ChallanDto>> siteToSiteTransfer(
            @AuthenticationPrincipal AppUser user,
            @RequestBody SiteTransferRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.SITE_TRANSFER);
        ShutteringCompany company = requireCompany(user);
        Long cid = company.getId();
        if (req == null || req.fromSiteId() == null || req.toSiteId() == null || req.inventoryItemId() == null || req.quantity() <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Source site, destination site, item, and positive qty are required.");
        }
        if (req.fromSiteId().equals(req.toSiteId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Source and destination sites must be different.");
        }
        SiteAccount fromSite = siteRepository.findByIdAndCompanyId(req.fromSiteId(), cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Source site not found."));
        SiteAccount toSite = siteRepository.findByIdAndCompanyId(req.toSiteId(), cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Destination site not found."));
        InventoryItem item = inventoryRepository.findByIdAndCompanyId(req.inventoryItemId(), cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Inventory item not found."));

        int pending = computeSitePendingForItem(cid, fromSite.getId(), item.getId());
        if (req.quantity() > pending) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Transfer qty (" + req.quantity() + ") exceeds pending on source site (" + pending + ").");
        }

        long count = challanRepository.countByCompanyId(cid) + 1;
        LocalDate date = req.transferDate() != null ? req.transferDate() : LocalDate.now();
        String ref = "TR-" + String.format("%04d", count);

        Challan outChallan = challanRepository.save(Challan.builder()
                .company(company)
                .site(fromSite)
                .inventoryItem(item)
                .challanNumber(ref + "-OUT")
                .type(ChallanType.TRANSFER_OUT)
                .quantity(req.quantity())
                .ratePerDay(item.getDailyRate())
                .targetSiteName(toSite.getSiteName())
                .vehicleNo(nvl(req.vehicleNo()))
                .notes(nvl(req.notes()))
                .challanDate(date)
                .build());

        Challan inChallan = challanRepository.save(Challan.builder()
                .company(company)
                .site(toSite)
                .inventoryItem(item)
                .challanNumber(ref + "-IN")
                .type(ChallanType.TRANSFER_IN)
                .quantity(req.quantity())
                .ratePerDay(item.getDailyRate())
                .targetSiteName(fromSite.getSiteName())
                .vehicleNo(nvl(req.vehicleNo()))
                .notes(nvl(req.notes()))
                .challanDate(date)
                .build());

        return ResponseEntity.status(HttpStatus.CREATED).body(List.of(toChallanDto(outChallan), toChallanDto(inChallan)));
    }

    // --- Other Charges (F9) ---

    @GetMapping("/other-charges")
    public ResponseEntity<List<OtherChargeDto>> listOtherCharges(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.PAYMENTS_VIEW);
        Long cid = requireCompany(user).getId();
        return ResponseEntity.ok(otherChargeRepository.findByCompanyIdOrderByCreatedAtDesc(cid).stream().map(this::toOtherChargeDto).toList());
    }

    @PostMapping("/other-charges")
    @Transactional
    public ResponseEntity<OtherChargeDto> createOtherCharge(@AuthenticationPrincipal AppUser user, @RequestBody OtherChargeRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.OTHER_CHARGES);
        ShutteringCompany company = requireCompany(user);
        Long cid = company.getId();
        if (req == null || req.siteId() == null || req.amount() == null || req.amount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Site and positive charge amount are required.");
        }
        SiteAccount site = siteRepository.findByIdAndCompanyId(req.siteId(), cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Site not found."));

        OtherCharge oc = applySingleOtherCharge(
                company,
                site,
                !isBlank(req.chargeType()) ? req.chargeType().trim() : "Other Charge",
                !isBlank(req.chargeTitle()) ? req.chargeTitle().trim() : nvl(req.description()),
                nvl(req.description()),
                req.amount(),
                req.gstPercent(),
                req.chargeDate()
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(toOtherChargeDto(oc));
    }

    @PostMapping("/other-charges/batch")
    @Transactional
    public ResponseEntity<List<OtherChargeDto>> createOtherChargesBatch(
            @AuthenticationPrincipal AppUser user,
            @RequestBody OtherChargeBatchRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.OTHER_CHARGES);
        ShutteringCompany company = requireCompany(user);
        Long cid = company.getId();
        if (req == null || req.siteId() == null || req.charges() == null || req.charges().isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Site and at least one charge are required.");
        }
        SiteAccount site = siteRepository.findByIdAndCompanyId(req.siteId(), cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Site not found."));

        List<OtherChargeDto> saved = new ArrayList<>();
        for (OtherChargeLineRequest line : req.charges()) {
            if (line.amount() == null || line.amount().compareTo(BigDecimal.ZERO) <= 0 || isBlank(line.chargeTitle())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Each charge requires a title and positive amount.");
            }
            OtherCharge oc = applySingleOtherCharge(
                    company,
                    site,
                    !isBlank(line.chargeType()) ? line.chargeType().trim() : "Other Charge",
                    line.chargeTitle().trim(),
                    line.chargeTitle().trim(),
                    line.amount(),
                    line.gstPercent(),
                    req.chargeDate()
            );
            saved.add(toOtherChargeDto(oc));
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    // --- Payments (F8) ---

    @GetMapping("/payments")
    public ResponseEntity<List<PaymentDto>> listPayments(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.PAYMENTS_VIEW);
        Long cid = requireCompany(user).getId();
        return ResponseEntity.ok(paymentRecordRepository.findByCompanyIdOrderByCreatedAtDesc(cid).stream().map(this::toPaymentDto).toList());
    }

    @PostMapping("/payments")
    @Transactional
    public ResponseEntity<PaymentDto> createPayment(@AuthenticationPrincipal AppUser user, @RequestBody PaymentRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.PAYMENTS_RECEIVE);
        ShutteringCompany company = requireCompany(user);
        Long cid = company.getId();
        if (req == null || req.siteId() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Site is required.");
        }
        BigDecimal amt = req.amount() != null ? req.amount() : BigDecimal.ZERO;
        BigDecimal tds = req.tdsAmount() != null ? req.tdsAmount() : BigDecimal.ZERO;
        String paymentType = !isBlank(req.paymentType()) ? req.paymentType().trim() : "Received";
        BigDecimal delta = amt.add(tds);
        if (delta.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Payment or TDS amount must be positive.");
        }

        SiteAccount site = siteRepository.findByIdAndCompanyId(req.siteId(), cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Site not found."));

        RentalInvoice inv = null;
        if (req.invoiceId() != null && !"Refunded".equalsIgnoreCase(paymentType)) {
            inv = invoiceRepository.findByIdAndCompanyId(req.invoiceId(), cid).orElse(null);
            if (inv != null) {
                inv.setPaidAmount(inv.getPaidAmount().add(amt));
                inv.setTdsAmount(inv.getTdsAmount().add(tds));
                BigDecimal settled = inv.getPaidAmount().add(inv.getTdsAmount());
                inv.setStatus(settled.compareTo(inv.getTotalAmount()) >= 0 ? "PAID" : "PARTIAL");
                invoiceRepository.save(inv);
            }
        }

        if ("Refunded".equalsIgnoreCase(paymentType)) {
            site.setBalanceDue(site.getBalanceDue().add(amt));
        } else {
            site.setBalanceDue(site.getBalanceDue().subtract(delta).max(BigDecimal.ZERO));
        }
        site.setLastPaymentAt(java.time.Instant.now());
        site.setLastActivityAt(java.time.Instant.now());
        siteRepository.save(site);

        long count = paymentRecordRepository.countByCompanyId(cid) + 1;
        PaymentRecord rec = PaymentRecord.builder()
                .company(company)
                .site(site)
                .invoice(inv)
                .receiptNumber("RCP-" + String.format("%04d", count))
                .amount(amt.setScale(2, RoundingMode.HALF_UP))
                .tdsAmount(tds.setScale(2, RoundingMode.HALF_UP))
                .paymentMode(!isBlank(req.paymentMode()) ? req.paymentMode().trim().toUpperCase() : "UPI")
                .paymentType(paymentType)
                .tdsSection(nvl(req.tdsSection()))
                .referenceNo(nvl(req.referenceNo()))
                .notes(nvl(req.notes()))
                .paymentDate(req.paymentDate() != null ? req.paymentDate() : LocalDate.now())
                .build();
        return ResponseEntity.status(HttpStatus.CREATED).body(toPaymentDto(paymentRecordRepository.save(rec)));
    }

    // --- Rental Invoices & Bulk Invoices ---

    @GetMapping("/invoices")
    public ResponseEntity<List<InvoiceDto>> listInvoices(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.INVOICES_VIEW);
        Long companyId = requireCompany(user).getId();
        return ResponseEntity.ok(invoiceRepository.findByCompanyIdOrderByCreatedAtDesc(companyId).stream().map(this::toInvoiceDto).toList());
    }

    @PostMapping("/invoices")
    @Transactional
    public ResponseEntity<InvoiceDto> createInvoice(@AuthenticationPrincipal AppUser user, @RequestBody InvoiceRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.INVOICES_CREATE);
        ShutteringCompany company = requireCompany(user);
        Long companyId = company.getId();
        if (req == null || req.siteId() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Site is required.");
        }
        SiteAccount site = siteRepository.findByIdAndCompanyId(req.siteId(), companyId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Site not found."));

        LocalDate from = req.billingFrom() != null ? req.billingFrom() : LocalDate.now().withDayOfMonth(1);
        LocalDate to = req.billingTo() != null ? req.billingTo() : LocalDate.now();
        long days = Math.max(1, ChronoUnit.DAYS.between(from, to) + 1);

        BigDecimal base = req.baseAmount();
        if (base == null || base.compareTo(BigDecimal.ZERO) <= 0) {
            base = computeSiteDailyRent(companyId, site.getId()).multiply(BigDecimal.valueOf(days)).setScale(2, RoundingMode.HALF_UP);
        }
        if (base.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Base rental amount is 0 (no active billable items or manual amount entered).");
        }

        BigDecimal discount = req.discountAmount() != null ? req.discountAmount().max(BigDecimal.ZERO) : BigDecimal.ZERO;
        BigDecimal netBase = base.subtract(discount).max(BigDecimal.ZERO);
        BigDecimal defaultGst = "NO_GST".equalsIgnoreCase(site.getGstMode()) ? BigDecimal.ZERO : null;

        return ResponseEntity.status(HttpStatus.CREATED).body(
                createSingleInvoice(
                        company, site, req.customInvoiceNumber(), req.billDurationMode(),
                        from, to, netBase, discount, req.gstPercent() != null ? req.gstPercent() : defaultGst
                )
        );
    }

    @PostMapping("/invoices/bulk")
    @Transactional
    public ResponseEntity<List<InvoiceDto>> createBulkInvoices(@AuthenticationPrincipal AppUser user, @RequestBody BulkInvoiceRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.INVOICES_CREATE);
        ShutteringCompany company = requireCompany(user);
        Long cid = company.getId();
        LocalDate from = req != null && req.billingFrom() != null ? req.billingFrom() : LocalDate.now().withDayOfMonth(1);
        LocalDate to = req != null && req.billingTo() != null ? req.billingTo() : LocalDate.now();
        long days = Math.max(1, ChronoUnit.DAYS.between(from, to) + 1);
        BigDecimal gstPct = req != null ? req.gstPercent() : null;
        BigDecimal discountPct = req != null && req.discountPercent() != null ? req.discountPercent().max(BigDecimal.ZERO) : BigDecimal.ZERO;

        List<SiteAccount> targetSites;
        if (req != null && req.siteIds() != null && !req.siteIds().isEmpty()) {
            targetSites = new ArrayList<>();
            for (Long sId : req.siteIds()) {
                siteRepository.findByIdAndCompanyId(sId, cid).ifPresent(targetSites::add);
            }
        } else {
            targetSites = siteRepository.findByCompanyIdAndStatusOrderByUpdatedAtDesc(cid, SiteStatus.CURRENT);
        }

        List<InvoiceDto> created = new ArrayList<>();
        for (SiteAccount site : targetSites) {
            BigDecimal estimatedDaily = computeSiteDailyRent(cid, site.getId());
            if (estimatedDaily.compareTo(BigDecimal.ZERO) > 0) {
                BigDecimal gross = estimatedDaily.multiply(BigDecimal.valueOf(days)).setScale(2, RoundingMode.HALF_UP);
                BigDecimal discount = gross.multiply(discountPct).divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);
                BigDecimal netBase = gross.subtract(discount).max(BigDecimal.ZERO);
                BigDecimal effectiveGst = gstPct != null ? gstPct : ("NO_GST".equalsIgnoreCase(site.getGstMode()) ? BigDecimal.ZERO : null);
                created.add(createSingleInvoice(company, site, null, "DATE_RANGE", from, to, netBase, discount, effectiveGst));
            }
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PostMapping("/invoices/{id}/pay")
    @Transactional
    public ResponseEntity<InvoiceDto> recordPayment(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id,
            @RequestBody InvoicePaymentRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.PAYMENTS_RECEIVE);
        ShutteringCompany company = requireCompany(user);
        Long companyId = company.getId();
        RentalInvoice invoice = invoiceRepository.findByIdAndCompanyId(id, companyId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Invoice not found."));

        BigDecimal pay = req.paidAmount() != null ? req.paidAmount() : BigDecimal.ZERO;
        BigDecimal tds = req.tdsAmount() != null ? req.tdsAmount() : BigDecimal.ZERO;
        BigDecimal delta = pay.add(tds);
        if (delta.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Payment or TDS amount must be positive.");
        }

        invoice.setPaidAmount(invoice.getPaidAmount().add(pay));
        invoice.setTdsAmount(invoice.getTdsAmount().add(tds));
        BigDecimal settled = invoice.getPaidAmount().add(invoice.getTdsAmount());
        invoice.setStatus(settled.compareTo(invoice.getTotalAmount()) >= 0 ? "PAID" : "PARTIAL");
        invoice = invoiceRepository.save(invoice);

        SiteAccount site = invoice.getSite();
        site.setBalanceDue(site.getBalanceDue().subtract(delta).max(BigDecimal.ZERO));
        site.setLastPaymentAt(java.time.Instant.now());
        site.setLastActivityAt(java.time.Instant.now());
        siteRepository.save(site);

        long count = paymentRecordRepository.countByCompanyId(companyId) + 1;
        paymentRecordRepository.save(PaymentRecord.builder()
                .company(company)
                .site(site)
                .invoice(invoice)
                .receiptNumber("RCP-" + String.format("%04d", count))
                .amount(pay.setScale(2, RoundingMode.HALF_UP))
                .tdsAmount(tds.setScale(2, RoundingMode.HALF_UP))
                .paymentMode("UPI")
                .notes("Invoice " + invoice.getInvoiceNumber())
                .paymentDate(LocalDate.now())
                .build());

        return ResponseEntity.ok(toInvoiceDto(invoice));
    }

    // --- Sale Invoices ---

    @GetMapping("/sale-invoices")
    public ResponseEntity<List<SaleInvoiceDto>> listSaleInvoices(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireAnyTask(user, TaskPermissionService.SALE_INVOICES, TaskPermissionService.INVOICES_VIEW);
        Long cid = requireCompany(user).getId();
        return ResponseEntity.ok(saleInvoiceRepository.findByCompanyIdOrderByCreatedAtDesc(cid).stream().map(this::toSaleInvoiceDto).toList());
    }

    @PostMapping("/sale-invoices")
    @Transactional
    public ResponseEntity<SaleInvoiceDto> createSaleInvoice(@AuthenticationPrincipal AppUser user, @RequestBody SaleInvoiceRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.SALE_INVOICES);
        ShutteringCompany company = requireCompany(user);
        if (req == null || isBlank(req.partyName())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Party name is required.");
        }

        BigDecimal base = BigDecimal.ZERO;
        int totalQty = 0;
        String summaryItemName = "";
        BigDecimal firstUnitPrice = BigDecimal.ZERO;
        String serializedItems = nvl(req.itemsJson());

        if (req.items() != null && !req.items().isEmpty()) {
            List<String> names = new ArrayList<>();
            for (int i = 0; i < req.items().size(); i++) {
                SaleInvoiceLineRequest line = req.items().get(i);
                int q = line.quantity() != null ? line.quantity() : 0;
                BigDecimal r = line.rate() != null ? line.rate() : BigDecimal.ZERO;
                if (isBlank(line.itemName()) || q <= 0 || r.compareTo(BigDecimal.ZERO) < 0) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Each line item needs item name, positive quantity, and rate.");
                }
                if (i == 0) firstUnitPrice = r;
                totalQty += q;
                base = base.add(r.multiply(BigDecimal.valueOf(q)));
                names.add(line.itemName().trim());
                adjustInventorySoldQty(company.getId(), line.itemName().trim(), q);
            }
            summaryItemName = String.join(", ", names);
        } else {
            int q = req.quantity() != null ? req.quantity() : 0;
            if (isBlank(req.itemName()) || q <= 0 || req.unitPrice() == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Customer name, item name, positive quantity, and unit price are required.");
            }
            summaryItemName = req.itemName().trim();
            totalQty = q;
            firstUnitPrice = req.unitPrice();
            base = req.unitPrice().multiply(BigDecimal.valueOf(q));
            adjustInventorySoldQty(company.getId(), summaryItemName, q);
        }

        BigDecimal discount = req.discountAmount() != null ? req.discountAmount().max(BigDecimal.ZERO) : BigDecimal.ZERO;
        BigDecimal netBase = base.subtract(discount).max(BigDecimal.ZERO);
        String gstType = !isBlank(req.gstType()) ? req.gstType().trim() : (req.gstPercent() != null && req.gstPercent().compareTo(BigDecimal.ZERO) > 0 ? "SGST + CGST" : "NO GST");
        BigDecimal gstPct = "NO GST".equalsIgnoreCase(gstType)
                ? BigDecimal.ZERO
                : (req.gstPercent() != null ? req.gstPercent() : new BigDecimal("18.00"));
        BigDecimal total = netBase.add(netBase.multiply(gstPct).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP));

        long count = saleInvoiceRepository.countByCompanyId(company.getId()) + 1;
        String invNo = !isBlank(req.customInvoiceNumber())
                ? req.customInvoiceNumber().trim()
                : "SALE-" + String.format("%04d", count);

        SaleInvoice s = SaleInvoice.builder()
                .company(company)
                .invoiceNumber(invNo)
                .partyName(req.partyName().trim())
                .customerGstin(nvl(req.customerGstin()).toUpperCase())
                .address1(nvl(req.address1()))
                .address2(nvl(req.address2()))
                .place(nvl(req.place()))
                .state(nvl(req.state()))
                .pincode(nvl(req.pincode()))
                .gstType(gstType)
                .discountAmount(discount.setScale(2, RoundingMode.HALF_UP))
                .itemsJson(serializedItems)
                .itemName(summaryItemName)
                .quantity(totalQty)
                .unitPrice(firstUnitPrice.setScale(2, RoundingMode.HALF_UP))
                .gstPercent(gstPct.setScale(2, RoundingMode.HALF_UP))
                .totalAmount(total.setScale(2, RoundingMode.HALF_UP))
                .saleDate(req.saleDate() != null ? req.saleDate() : LocalDate.now())
                .status("UNPAID")
                .build();
        return ResponseEntity.status(HttpStatus.CREATED).body(toSaleInvoiceDto(saleInvoiceRepository.save(s)));
    }

    @PostMapping("/sale-invoices/{id}/mark-paid")
    @Transactional
    public ResponseEntity<SaleInvoiceDto> markSalePaid(@AuthenticationPrincipal AppUser user, @PathVariable Long id) {
        taskPermissionService.requireTask(user, TaskPermissionService.SALE_INVOICES);
        Long cid = requireCompany(user).getId();
        SaleInvoice s = saleInvoiceRepository.findByIdAndCompanyId(id, cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Sale invoice not found."));
        s.setStatus("PAID");
        return ResponseEntity.ok(toSaleInvoiceDto(saleInvoiceRepository.save(s)));
    }

    @DeleteMapping("/sale-invoices/{id}")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteSaleInvoice(@AuthenticationPrincipal AppUser user, @PathVariable Long id) {
        taskPermissionService.requireTask(user, TaskPermissionService.SALE_INVOICES);
        Long cid = requireCompany(user).getId();
        SaleInvoice s = saleInvoiceRepository.findByIdAndCompanyId(id, cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Sale invoice not found."));
        saleInvoiceRepository.delete(s);
        return ResponseEntity.ok(Map.of("message", "Sale invoice deleted."));
    }

    private void adjustInventorySoldQty(Long companyId, String itemName, int qty) {
        for (InventoryItem inv : inventoryRepository.findByCompanyIdOrderByIdAsc(companyId)) {
            if (inv.getItemName().equalsIgnoreCase(itemName)) {
                int currentSold = inv.getSoldQty() != null ? inv.getSoldQty() : 0;
                inv.setSoldQty(currentSold + qty);
                if (inv.getAvailableQty() >= qty) {
                    inv.setAvailableQty(inv.getAvailableQty() - qty);
                }
                inventoryRepository.save(inv);
                break;
            }
        }
    }

    // --- Helpers ---

    private String generateChallanNumber(ShutteringCompany company, ChallanType type) {
        CompanySettings settings = getOrInitSettings(company);
        String prefix = switch (type) {
            case ISSUE -> !isBlank(settings.getChallanPrefix()) ? settings.getChallanPrefix().trim() : "IH-";
            case RECEIVE, RECEIVE_EXCESS -> !isBlank(settings.getReceivingPrefix()) ? settings.getReceivingPrefix().trim() : "RH-";
            case LOST -> "LC-";
            case TRANSFER_OUT, TRANSFER_IN -> "TR-";
        };
        if ("DC".equalsIgnoreCase(prefix)) prefix = "IH-";
        if ("RC".equalsIgnoreCase(prefix)) prefix = "RH-";
        int digits = (settings.getChallanDigits() != null && settings.getChallanDigits() > 0) ? settings.getChallanDigits() : 3;
        java.util.Set<String> existing = challanRepository.findByCompanyIdOrderByCreatedAtDesc(company.getId()).stream()
                .map(Challan::getChallanNumber)
                .filter(java.util.Objects::nonNull)
                .collect(java.util.stream.Collectors.toSet());
        int seq = 1;
        while (true) {
            String candidate = prefix + String.format("%0" + digits + "d", seq);
            if (!existing.contains(candidate)) {
                return candidate;
            }
            seq++;
        }
    }

    private Challan applyChallanLine(
            ShutteringCompany company,
            SiteAccount site,
            InventoryItem item,
            ChallanType type,
            int quantity,
            int excessQuantity,
            BigDecimal ratePerDay,
            BigDecimal transportCharge,
            BigDecimal damagedCharge,
            BigDecimal advanceOrDeposit,
            String targetSiteName,
            String vehicleNo,
            String transporterName,
            String timeSlot,
            String notes,
            LocalDate challanDate,
            String challanNumber) {
        Long companyId = company.getId();
        int preAvailable = item.getAvailableQty();
        if (type == ChallanType.ISSUE) {
            if (item.getAvailableQty() < quantity) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Insufficient godown stock for " + item.getItemName() + ". Available: " + item.getAvailableQty());
            }
            item.setAvailableQty(item.getAvailableQty() - quantity);
            item.setIssuedQty(item.getIssuedQty() + quantity);
        } else if (type == ChallanType.RECEIVE) {
            int sitePending = computeSitePendingForItem(companyId, site.getId(), item.getId());
            if (quantity > sitePending) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Receive qty (" + quantity + ") for " + item.getItemName() + " exceeds site pending (" + sitePending + "). Use Excess Quantity if returning extra.");
            }
            item.setIssuedQty(Math.max(0, item.getIssuedQty() - quantity));
            item.setAvailableQty(item.getAvailableQty() + quantity);
        } else if (type == ChallanType.RECEIVE_EXCESS) {
            int sitePending = computeSitePendingForItem(companyId, site.getId(), item.getId());
            int deductIssued = Math.min(sitePending, quantity);
            item.setIssuedQty(Math.max(0, item.getIssuedQty() - deductIssued));
            item.setAvailableQty(item.getAvailableQty() + quantity);
        } else if (type == ChallanType.LOST) {
            int sitePending = computeSitePendingForItem(companyId, site.getId(), item.getId());
            if (quantity > sitePending) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Lost qty (" + quantity + ") for " + item.getItemName() + " exceeds site pending (" + sitePending + ").");
            }
            item.setIssuedQty(Math.max(0, item.getIssuedQty() - quantity));
            item.setLostQty(item.getLostQty() + quantity);
            if (damagedCharge != null && damagedCharge.compareTo(BigDecimal.ZERO) > 0) {
                site.setBalanceDue(site.getBalanceDue().add(damagedCharge));
            }
        }
        inventoryRepository.save(item);
        LocalDate effectiveDate = challanDate != null ? challanDate : LocalDate.now();
        if (type == ChallanType.ISSUE) {
            dailyGodownStockService.applyMovementDelta(company, item, effectiveDate, 0, 0, quantity, "challan:" + challanNumber, preAvailable);
        } else if (type == ChallanType.RECEIVE || type == ChallanType.RECEIVE_EXCESS) {
            dailyGodownStockService.applyMovementDelta(company, item, effectiveDate, quantity, 0, 0, "challan:" + challanNumber, preAvailable);
        }

        Challan challan = Challan.builder()
                .company(company)
                .site(site)
                .inventoryItem(item)
                .challanNumber(challanNumber)
                .type(type)
                .quantity(quantity)
                .excessQuantity(excessQuantity > 0 ? excessQuantity : null)
                .ratePerDay(ratePerDay != null ? ratePerDay : item.getDailyRate())
                .transportCharge(transportCharge != null ? transportCharge : BigDecimal.ZERO)
                .damagedCharge(damagedCharge != null ? damagedCharge : BigDecimal.ZERO)
                .advanceOrDeposit(advanceOrDeposit)
                .targetSiteName(nvl(targetSiteName))
                .vehicleNo(nvl(vehicleNo))
                .transporterName(nvl(transporterName))
                .timeSlot(nvl(timeSlot))
                .notes(nvl(notes))
                .challanDate(effectiveDate)
                .build();
        site.setLastActivityAt(java.time.Instant.now());
        siteRepository.save(site);
        return challanRepository.save(challan);
    }

    private void recordAdvancePayment(ShutteringCompany company, SiteAccount site, BigDecimal amount, LocalDate date, String challanNo) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) return;
        site.setBalanceDue(site.getBalanceDue().subtract(amount).max(BigDecimal.ZERO));
        site.setLastPaymentAt(java.time.Instant.now());
        siteRepository.save(site);
        long count = paymentRecordRepository.countByCompanyId(company.getId()) + 1;
        paymentRecordRepository.save(PaymentRecord.builder()
                .company(company)
                .site(site)
                .receiptNumber("RCP-" + String.format("%04d", count))
                .amount(amount.setScale(2, RoundingMode.HALF_UP))
                .tdsAmount(BigDecimal.ZERO)
                .paymentMode("CASH")
                .paymentType("Received")
                .referenceNo(challanNo)
                .notes("Advance / Deposit with " + challanNo)
                .paymentDate(date != null ? date : LocalDate.now())
                .build());
    }

    private OtherCharge applySingleOtherCharge(
            ShutteringCompany company,
            SiteAccount site,
            String chargeType,
            String chargeTitle,
            String description,
            BigDecimal amount,
            BigDecimal gstPercent,
            LocalDate chargeDate) {
        BigDecimal gstPct = gstPercent != null ? gstPercent : BigDecimal.ZERO;
        BigDecimal total = amount.add(amount.multiply(gstPct).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP));

        OtherCharge oc = OtherCharge.builder()
                .company(company)
                .site(site)
                .chargeType(chargeType)
                .chargeTitle(chargeTitle)
                .description(description)
                .amount(amount.setScale(2, RoundingMode.HALF_UP))
                .gstPercent(gstPct)
                .totalAmount(total.setScale(2, RoundingMode.HALF_UP))
                .chargeDate(chargeDate != null ? chargeDate : LocalDate.now())
                .build();
        oc = otherChargeRepository.save(oc);

        if ("Security Refund".equalsIgnoreCase(chargeType) || "Security Deposit".equalsIgnoreCase(chargeType)) {
            if ("Security Refund".equalsIgnoreCase(chargeType)) {
                site.setBalanceDue(site.getBalanceDue().subtract(oc.getTotalAmount()).max(BigDecimal.ZERO));
            }
        } else {
            site.setBalanceDue(site.getBalanceDue().add(oc.getTotalAmount()));
        }
        site.setLastActivityAt(java.time.Instant.now());
        siteRepository.save(site);
        return oc;
    }

    private InvoiceDto createSingleInvoice(
            ShutteringCompany company,
            SiteAccount site,
            String customInvoiceNumber,
            String billDurationMode,
            LocalDate from,
            LocalDate to,
            BigDecimal baseAmount,
            BigDecimal discountAmount,
            BigDecimal gstPercent) {
        CompanySettings settings = getOrInitSettings(company);
        BigDecimal gstPct = gstPercent != null ? gstPercent : settings.getDefaultGstPercent();
        BigDecimal gstAmount = baseAmount.multiply(gstPct).divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);
        BigDecimal total = baseAmount.add(gstAmount);
        long count = invoiceRepository.countByCompanyId(company.getId()) + 1;
        String invNumber = !isBlank(customInvoiceNumber)
                ? settings.getInvoicePrefix() + customInvoiceNumber.trim()
                : settings.getInvoicePrefix() + LocalDate.now().getYear() + "-" + String.format("%04d", count);

        RentalInvoice invoice = RentalInvoice.builder()
                .company(company)
                .site(site)
                .invoiceNumber(invNumber)
                .billDurationMode(!isBlank(billDurationMode) ? billDurationMode : "COMPLETE")
                .billingFrom(from != null ? from : LocalDate.now().withDayOfMonth(1))
                .billingTo(to != null ? to : LocalDate.now())
                .baseAmount(baseAmount.setScale(2, RoundingMode.HALF_UP))
                .discountAmount(discountAmount != null ? discountAmount.setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO)
                .gstPercent(gstPct.setScale(2, RoundingMode.HALF_UP))
                .totalAmount(total.setScale(2, RoundingMode.HALF_UP))
                .paidAmount(BigDecimal.ZERO)
                .tdsAmount(BigDecimal.ZERO)
                .status("UNPAID")
                .build();
        invoice = invoiceRepository.save(invoice);

        site.setBalanceDue(site.getBalanceDue().add(invoice.getTotalAmount()));
        site.setLastActivityAt(java.time.Instant.now());
        siteRepository.save(site);
        return toInvoiceDto(invoice);
    }

    private CompanySettings getOrInitSettings(ShutteringCompany company) {
        return settingsRepository.findByCompanyId(company.getId())
                .orElseGet(() -> settingsRepository.save(CompanySettings.builder().company(company).build()));
    }

    private ShutteringCompany requireCompany(AppUser user) {
        if (user == null || user.getCompany() == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Company account required.");
        }
        return companyRepository.findById(user.getCompany().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Company not found."));
    }

    private int computeSitePendingForItem(Long companyId, Long siteId, Long itemId) {
        int net = 0;
        for (Challan c : challanRepository.findByCompanyIdAndSiteIdOrderByCreatedAtDesc(companyId, siteId)) {
            if (c.getInventoryItem().getId().equals(itemId)) {
                net += signForChallan(c.getType()) * c.getQuantity();
            }
        }
        return Math.max(0, net);
    }

    private BigDecimal computeSiteDailyRent(Long companyId, Long siteId) {
        Map<Long, Integer> qtyByItem = new HashMap<>();
        Map<Long, BigDecimal> rateByItem = new HashMap<>();
        for (Challan c : challanRepository.findByCompanyIdAndSiteIdOrderByCreatedAtDesc(companyId, siteId)) {
            Long itemId = c.getInventoryItem().getId();
            qtyByItem.merge(itemId, signForChallan(c.getType()) * c.getQuantity(), Integer::sum);
            rateByItem.putIfAbsent(itemId, c.getRatePerDay());
        }
        BigDecimal total = BigDecimal.ZERO;
        for (var entry : qtyByItem.entrySet()) {
            int qty = Math.max(0, entry.getValue());
            BigDecimal rate = rateByItem.getOrDefault(entry.getKey(), BigDecimal.ZERO);
            total = total.add(rate.multiply(BigDecimal.valueOf(qty)));
        }
        return total;
    }

    private static int signForChallan(ChallanType type) {
        return switch (type) {
            case ISSUE, TRANSFER_IN -> 1;
            case RECEIVE, RECEIVE_EXCESS, LOST, TRANSFER_OUT -> -1;
        };
    }

    private static String normalizePartyGstin(String raw) {
        if (raw == null) return "";
        return raw.trim().toUpperCase(java.util.Locale.ROOT).replaceAll("\\s+", "");
    }

    private static String resolvePartyStatus(Party p) {
        if (p == null) return "ACTIVE";
        if (p.getStatus() != null && !p.getStatus().isBlank()) {
            String up = p.getStatus().trim().toUpperCase(java.util.Locale.ROOT);
            if ("INACTIVE".equals(up) || "INTERNAL_BRANCH".equals(up) || "ACTIVE".equals(up)) {
                return up;
            }
        }
        return Boolean.FALSE.equals(p.getActive()) ? "INACTIVE" : "ACTIVE";
    }

    private static String normalizePartyStatus(String rawStatus, Boolean activeFlag) {
        if (rawStatus != null && !rawStatus.isBlank()) {
            String up = rawStatus.trim().toUpperCase(java.util.Locale.ROOT).replace('-', '_').replace(' ', '_');
            if ("INTERNAL_BRANCH".equals(up) || "INTERNALBRANCH".equals(up) || "BRANCH".equals(up)) {
                return "INTERNAL_BRANCH";
            }
            if ("INACTIVE".equals(up) || "DISABLED".equals(up)) {
                return "INACTIVE";
            }
            if ("ACTIVE".equals(up)) {
                return "ACTIVE";
            }
        }
        return Boolean.FALSE.equals(activeFlag) ? "INACTIVE" : "ACTIVE";
    }

    private void assertNoDuplicatePartyGstin(Long companyId, String regType, String cleanGstin, Long excludeId) {
        if ("UNREGISTERED".equalsIgnoreCase(regType)) return;
        if (cleanGstin == null || cleanGstin.isEmpty()) return;
        for (Party existing : partyRepository.findByCompanyIdOrderByCreatedAtDesc(companyId)) {
            if (excludeId != null && excludeId.equals(existing.getId())) continue;
            if ("UNREGISTERED".equalsIgnoreCase(existing.getGstRegistrationType())) continue;
            if (cleanGstin.equals(normalizePartyGstin(existing.getGstin()))) {
                throw new ApiException(
                        HttpStatus.CONFLICT,
                        "Duplicate GST Number: " + cleanGstin + " is already assigned to party \"" + existing.getName() + "\". Two parties cannot share the same GSTIN."
                );
            }
        }
    }

    private static final tools.jackson.databind.ObjectMapper PARTY_JSON =
            new tools.jackson.databind.ObjectMapper();

    private static String normalizeYesNo(String raw) {
        if (raw == null) return "NO";
        String up = raw.trim().toUpperCase(java.util.Locale.ROOT);
        return ("YES".equals(up) || "TRUE".equals(up) || "Y".equals(up) || "1".equals(up)) ? "YES" : "NO";
    }

    private static String normalizeChequeBlank(String raw, String chequeFlag) {
        if (!"YES".equals(normalizeYesNo(chequeFlag))) {
            return "NOT_GIVEN";
        }
        if (raw == null || raw.isBlank()) {
            return "NO";
        }
        String up = raw.trim().toUpperCase(java.util.Locale.ROOT).replace('-', '_').replace(' ', '_');
        if ("NOT_GIVEN".equals(up) || "NONE".equals(up) || "NA".equals(up) || "N/A".equals(up) || "NO_CHEQUE".equals(up)) {
            return "NOT_GIVEN";
        }
        if ("YES".equals(up) || "TRUE".equals(up) || "Y".equals(up) || "1".equals(up) || "BLANK".equals(up)) {
            return "YES";
        }
        return "NO";
    }

    private static String normalizeWorkOrdersJson(String rawJson) {
        if (rawJson == null || rawJson.isBlank()) return "[]";
        try {
            tools.jackson.databind.JsonNode root = PARTY_JSON.readTree(rawJson);
            if (!root.isArray()) return "[]";
            java.util.List<java.util.Map<String, Object>> clean = new java.util.ArrayList<>();
            for (tools.jackson.databind.JsonNode n : root) {
                if (n == null || !n.isObject()) continue;
                String woNo = n.hasNonNull("woNo") ? n.get("woNo").asText("").trim() : "";
                String startDate = n.hasNonNull("startDate") ? n.get("startDate").asText("").trim() : "";
                String expiryDate = n.hasNonNull("expiryDate") ? n.get("expiryDate").asText("").trim() : "";
                double tons = 0.0;
                if (n.hasNonNull("tons")) {
                    try {
                        tons = Double.parseDouble(n.get("tons").asText("0").trim());
                        if (!Double.isFinite(tons) || tons < 0) tons = 0.0;
                    } catch (NumberFormatException ignored) {
                        tons = 0.0;
                    }
                }
                if (woNo.isEmpty() && startDate.isEmpty() && expiryDate.isEmpty() && tons == 0.0) continue;
                java.util.Map<String, Object> item = new java.util.LinkedHashMap<>();
                item.put("woNo", woNo);
                item.put("startDate", startDate);
                item.put("expiryDate", expiryDate);
                item.put("tons", Math.round(tons * 1000.0) / 1000.0);
                clean.add(item);
            }
            return PARTY_JSON.writeValueAsString(clean);
        } catch (Exception ignored) {
            return "[]";
        }
    }

    private static double computeTotalWorkOrderTons(String normalizedWorkOrdersJson, Double fallback) {
        double sum = 0.0;
        boolean parsedAny = false;
        try {
            tools.jackson.databind.JsonNode root = PARTY_JSON.readTree(normalizedWorkOrdersJson);
            if (root.isArray()) {
                for (tools.jackson.databind.JsonNode n : root) {
                    if (n != null && n.hasNonNull("tons")) {
                        double t = n.get("tons").asDouble(0.0);
                        if (Double.isFinite(t) && t > 0) sum += t;
                        parsedAny = true;
                    }
                }
                if (parsedAny || root.isEmpty()) {
                    return Math.round(sum * 1000.0) / 1000.0;
                }
            }
        } catch (Exception ignored) {
            // fall back below
        }
        return (fallback != null && Double.isFinite(fallback)) ? Math.max(0.0, fallback) : 0.0;
    }

    private PartyDto toPartyDto(Party p) {
        String st = resolvePartyStatus(p);
        String woJson = (p.getWorkOrdersJson() != null && !p.getWorkOrdersJson().isBlank()) ? p.getWorkOrdersJson() : "[]";
        double totalTons = p.getTotalWorkOrderTons() != null
                ? p.getTotalWorkOrderTons()
                : computeTotalWorkOrderTons(woJson, 0.0);
        String chq = p.getSecurityCheque() != null ? p.getSecurityCheque() : "NO";
        String chqBlank = normalizeChequeBlank(p.getSecurityChequeBlank(), chq);
        return new PartyDto(
                p.getId(), p.getPartyCode(), p.getGstRegistrationType(), p.getGstin(), p.getPan(),
                p.getName(), p.getBillingAddress(), p.getBillingAddressLine2(), p.getPlace(), p.getPincode(),
                p.getState(), p.getPhone(), p.getEmail(), p.getAddress(), p.getCity(), p.getNotes(), p.getCreatedAt(),
                !"INACTIVE".equals(st), st,
                woJson,
                totalTons,
                p.getAgreementSigned() != null ? p.getAgreementSigned() : "NO",
                p.getSecurityAmount() != null ? p.getSecurityAmount() : 0.0,
                chq,
                chqBlank,
                p.getSecurityChequeExpiryDate() != null ? p.getSecurityChequeExpiryDate() : ""
        );
    }

    private static String normalizeItemKey(String raw) {
        if (raw == null) return "";
        return raw.trim().toUpperCase(java.util.Locale.ROOT).replaceAll("\\s+", " ");
    }

    private void assertNoDuplicateInventoryItem(Long companyId, String rawItemName, Long excludeId) {
        String key = normalizeItemKey(rawItemName);
        if (key.isEmpty()) return;
        for (InventoryItem existing : inventoryRepository.findByCompanyIdOrderByIdAsc(companyId)) {
            if (excludeId != null && excludeId.equals(existing.getId())) continue;
            if (key.equals(normalizeItemKey(existing.getItemName()))) {
                throw new ApiException(HttpStatus.CONFLICT,
                        "Duplicate item: \"" + key + "\" already exists in Stock Sheet / Godown.");
            }
        }
    }

    private InventoryItem buildAndSaveInventoryItem(ShutteringCompany company, InventoryRequest req) {
        if (req == null || isBlank(req.category())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Category is required.");
        }
        String category = req.category().trim();
        String size = nvl(req.itemSize()).trim().toUpperCase(java.util.Locale.ROOT);
        String fullName = (!isBlank(req.itemName())
                ? req.itemName().trim()
                : (!size.isEmpty() ? category + " " + size : "")).toUpperCase(java.util.Locale.ROOT);
        if (isBlank(fullName)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Item size or name is required.");
        }
        assertNoDuplicateInventoryItem(company.getId(), fullName, null);
        int avail = req.availableQty() != null ? req.availableQty() : 0;
        double wt = req.unitWeightKg() != null ? req.unitWeightKg() : 0.0;
        if (avail < 0 || wt < 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Quantity and weight must be non-negative.");
        }
        if (itemCategoryRepository.findByCompanyIdAndNameIgnoreCase(company.getId(), category).isEmpty()) {
            itemCategoryRepository.save(ItemCategory.builder().company(company).name(category).build());
        }
        InventoryItem item = InventoryItem.builder()
                .company(company)
                .itemName(fullName)
                .itemSize(size)
                .category(category)
                .availableQty(avail)
                .issuedQty(0)
                .lostQty(0)
                .hiredQty(0)
                .scrappedQty(0)
                .soldQty(0)
                .unitWeightKg(wt)
                .dailyRate(req.dailyRate() != null ? req.dailyRate() : BigDecimal.ZERO)
                .unitValue(req.unitValue() != null ? req.unitValue() : BigDecimal.ZERO)
                .runningLengthMode(Boolean.TRUE.equals(req.runningLengthMode()))
                .lengthMtr(req.lengthMtr())
                .description(nvl(req.description()))
                .build();
        return inventoryRepository.save(item);
    }

    private void applyStockDelta(InventoryItem item, String type, int qty) {
        switch (type) {
            case "PURCHASE" -> item.setAvailableQty(item.getAvailableQty() + qty);
            case "HIRE_IN" -> {
                item.setAvailableQty(item.getAvailableQty() + qty);
                item.setHiredQty(item.getHiredQty() + qty);
            }
            case "HIRE_RETURN" -> {
                if (item.getAvailableQty() < qty) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Insufficient available stock to return hired items.");
                }
                item.setAvailableQty(item.getAvailableQty() - qty);
                item.setHiredQty(Math.max(0, item.getHiredQty() - qty));
            }
            case "SCRAP" -> {
                if (item.getAvailableQty() < qty) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Insufficient available stock to scrap " + item.getItemName() + ".");
                }
                item.setAvailableQty(item.getAvailableQty() - qty);
                item.setScrappedQty(item.getScrappedQty() + qty);
            }
            case "ADJUSTMENT" -> item.setAvailableQty(item.getAvailableQty() + qty);
            case "PRODUCTION" -> item.setAvailableQty(item.getAvailableQty() + qty);
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid stock transaction type.");
        }
        inventoryRepository.save(item);
    }

    private void syncDailyStockForTx(
            ShutteringCompany company,
            InventoryItem item,
            String type,
            int qty,
            LocalDate date,
            String actor,
            int preAvailable) {
        switch (type) {
            case "PURCHASE", "HIRE_IN", "ADJUSTMENT" ->
                    dailyGodownStockService.applyMovementDelta(company, item, date, qty, 0, 0, actor, preAvailable);
            case "PRODUCTION" ->
                    dailyGodownStockService.applyMovementDelta(company, item, date, 0, qty, 0, actor, preAvailable);
            case "SCRAP", "HIRE_RETURN" ->
                    dailyGodownStockService.applyMovementDelta(company, item, date, 0, 0, qty, actor, preAvailable);
            default -> {}
        }
    }

    private VendorDto toVendorDto(Vendor v) {
        return new VendorDto(
                v.getId(), v.getGstRegistrationType(), v.getGstin(), v.getPan(), v.getName(),
                v.getAddress(), v.getAddressLine2(), v.getPlace(), v.getPincode(), v.getState(),
                v.getPhone(), v.getNotes(), v.getCreatedAt(),
                v.getShipName(), v.getShipAddress(), v.getShipAddressLine2(),
                v.getShipPlace(), v.getShipPincode(), v.getShipState(), v.getShipGstin(),
                v.getActive() == null || Boolean.TRUE.equals(v.getActive())
        );
    }

    private ItemCategoryDto toCategoryDto(ItemCategory c) {
        return new ItemCategoryDto(c.getId(), c.getName(), c.isOneDayDiscount(), c.isPlate(), c.getCreatedAt());
    }

    private QuotationTableConfigDto toTableConfigDto(QuotationTableConfig c) {
        return new QuotationTableConfigDto(c.getId(), c.getTableTypeName(), c.getColumnCount(), c.getColumnsJson(), c.getCreatedAt());
    }

    private QuotationDto toQuotationDto(Quotation q) {
        return new QuotationDto(
                q.getId(), q.getQuotationNumber(), q.getPartyGstin(), q.getPartyName(), q.getPartyAddress(),
                q.getSiteName(), q.getPhone(), q.getQuotationDate(), q.getQuotationMessage(), q.getLabelsJson(),
                q.getTablesJson(), q.isShowGrandSum(), q.getBankAccountDetails(), q.getUpiId(), q.getTerms(),
                q.getItemSummary(), q.getEstimatedQty(), q.getRatePerDay(), q.getGstPercent(),
                q.getEstimatedMonthlyTotal(), q.getValidUntil(), q.getStatus(), q.isConvertedToAgreement(), q.getCreatedAt()
        );
    }

    private AgreementDto toAgreementDto(SiteAgreement a) {
        return new AgreementDto(a.getId(), a.getAgreementNumber(), a.getTitle(), a.getPartyId(), a.getPartyName(), a.getSiteName(), a.getRateSummary(), a.getTerms(), a.getStartDate(), a.getStatus(), a.getCreatedAt(), a.getUpdatedAt());
    }

    private SiteDto toSiteDto(Long companyId, SiteAccount s) {
        int pendingQty = 0;
        double pendingWeight = 0.0;
        for (Challan c : challanRepository.findByCompanyIdAndSiteIdOrderByCreatedAtDesc(companyId, s.getId())) {
            int sign = signForChallan(c.getType());
            pendingQty += sign * c.getQuantity();
            pendingWeight += sign * c.getQuantity() * c.getInventoryItem().getUnitWeightKg();
        }
        return new SiteDto(
                s.getId(),
                s.getSiteNumber(),
                s.getPartyId(),
                s.getPartyName(),
                s.getSiteName(),
                s.getAddressLine2(),
                s.getOpeningBalance(),
                s.getGstin(),
                s.getPhone(),
                s.getAddress(),
                s.getRentalType(),
                s.getAgreementId(),
                s.getAgreementTitle(),
                s.getAccountType(),
                s.isRecurringBills(),
                s.getGstMode(),
                s.getAdditionalInfo(),
                s.getStatus().name(),
                s.getBalanceDue(),
                Math.max(0, pendingQty),
                Math.max(0.0, Math.round(pendingWeight * 100.0) / 100.0),
                s.getLastPaymentAt(),
                s.getLastActivityAt(),
                s.getUpdatedAt()
        );
    }

    private InventoryDto toInventoryDto(InventoryItem i) {
        return new InventoryDto(
                i.getId(),
                i.getItemName() != null ? i.getItemName().toUpperCase(java.util.Locale.ROOT) : "",
                i.getItemSize() != null ? i.getItemSize().toUpperCase(java.util.Locale.ROOT) : "",
                i.getCategory(),
                i.getAvailableQty(), i.getIssuedQty(), i.getLostQty(), i.getHiredQty(),
                i.getScrappedQty(), i.getSoldQty() != null ? i.getSoldQty() : 0,
                i.getUnitWeightKg(), i.getDailyRate(), i.getUnitValue(),
                Boolean.TRUE.equals(i.getRunningLengthMode()), i.getLengthMtr(), i.getDescription()
        );
    }

    private StockTransactionDto toStockTxDto(StockTransaction t) {
        return new StockTransactionDto(
                t.getId(), t.getInventoryItem().getId(),
                t.getInventoryItem().getItemName() != null ? t.getInventoryItem().getItemName().toUpperCase(java.util.Locale.ROOT) : "",
                t.getVendor() != null ? t.getVendor().getId() : null,
                t.getVendor() != null ? t.getVendor().getName() : "Self / Internal",
                t.getType(), t.getQuantity(), t.getUnitRate(), t.getTotalAmount(),
                t.getBillNo(), t.getNotes(), t.getTransactionDate(),
                t.getTransactionDateTime() != null ? t.getTransactionDateTime() : t.getCreatedAt(),
                t.getCreatedAt()
        );
    }

    private ChallanDto toChallanDto(Challan c) {
        return new ChallanDto(
                c.getId(), c.getChallanNumber(), c.getSite().getId(), c.getSite().getSiteName(), c.getSite().getPartyName(),
                c.getInventoryItem().getId(),
                c.getInventoryItem().getItemName() != null ? c.getInventoryItem().getItemName().toUpperCase(java.util.Locale.ROOT) : "",
                c.getType().name(), c.getQuantity(),
                c.getExcessQuantity(), c.getRatePerDay(), c.getTransportCharge(), c.getDamagedCharge(), c.getAdvanceOrDeposit(),
                c.getTargetSiteName(), c.getVehicleNo(), c.getTransporterName(), c.getDriverMobile(), c.getEwayBillNo(), c.getHsnCode(),
                c.getEstimateValue(), c.getEstimateWeight(),
                c.getTimeSlot(), c.getNotes(), c.getChallanDate(), c.getCreatedAt(),
                c.getPlaceOfSupplyName(), c.getPlaceOfSupplyAddress(), c.getPlaceOfSupplyStateCode(), c.getPlaceOfSupplyGstin()
        );
    }

    private OtherChargeDto toOtherChargeDto(OtherCharge o) {
        return new OtherChargeDto(o.getId(), o.getSite().getId(), o.getSite().getSiteName(), o.getSite().getPartyName(), o.getChargeType(), o.getChargeTitle(), o.getDescription(), o.getAmount(), o.getGstPercent(), o.getTotalAmount(), o.getChargeDate(), o.getCreatedAt());
    }

    private PaymentDto toPaymentDto(PaymentRecord p) {
        return new PaymentDto(p.getId(), p.getReceiptNumber(), p.getSite().getId(), p.getSite().getSiteName(), p.getSite().getPartyName(), p.getInvoice() != null ? p.getInvoice().getId() : null, p.getInvoice() != null ? p.getInvoice().getInvoiceNumber() : null, p.getPaymentType(), p.getTdsSection(), p.getAmount(), p.getTdsAmount(), p.getPaymentMode(), p.getReferenceNo(), p.getNotes(), p.getPaymentDate(), p.getCreatedAt());
    }

    private InvoiceDto toInvoiceDto(RentalInvoice inv) {
        return new InvoiceDto(inv.getId(), inv.getInvoiceNumber(), inv.getSite().getId(), inv.getSite().getSiteName(), inv.getSite().getPartyName(), inv.getBillDurationMode(), inv.getBillingFrom(), inv.getBillingTo(), inv.getBaseAmount(), inv.getDiscountAmount(), inv.getGstPercent(), inv.getTotalAmount(), inv.getPaidAmount(), inv.getTdsAmount(), inv.getStatus(), inv.getCreatedAt());
    }

    private SaleInvoiceDto toSaleInvoiceDto(SaleInvoice s) {
        return new SaleInvoiceDto(
                s.getId(), s.getInvoiceNumber(), s.getPartyName(), s.getCustomerGstin(),
                s.getAddress1(), s.getAddress2(), s.getPlace(), s.getState(), s.getPincode(),
                s.getGstType(), s.getDiscountAmount() != null ? s.getDiscountAmount() : BigDecimal.ZERO,
                s.getItemsJson(),
                s.getItemName() != null ? s.getItemName().toUpperCase(java.util.Locale.ROOT) : "",
                s.getQuantity(), s.getUnitPrice(),
                s.getGstPercent(), s.getTotalAmount(), s.getSaleDate(), s.getStatus(), s.getCreatedAt()
        );
    }

    private void requireChallanTask(AppUser user, ChallanType type) {
        String key = switch (type) {
            case ISSUE -> TaskPermissionService.CHALLANS_ISSUE;
            case RECEIVE, RECEIVE_EXCESS -> TaskPermissionService.CHALLANS_RECEIVE;
            case LOST -> TaskPermissionService.CHALLANS_LOST;
            case TRANSFER_OUT, TRANSFER_IN -> TaskPermissionService.SITE_TRANSFER;
        };
        taskPermissionService.requireTask(user, key);
    }

    private static boolean isBlank(String s) {
        return s == null || s.trim().isEmpty();
    }

    private static String nvl(String s) {
        return s == null ? "" : s.trim();
    }
}
