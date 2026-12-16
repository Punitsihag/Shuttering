package com.shuttering.app.controller;

import com.shuttering.app.dto.Dtos.*;
import com.shuttering.app.entity.CompanyStatus;
import com.shuttering.app.entity.ShutteringCompany;
import com.shuttering.app.exception.ApiException;
import com.shuttering.app.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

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

    @GetMapping("/companies")
    public ResponseEntity<List<CompanySummaryDto>> listCompanies() {
        List<CompanySummaryDto> list = companyRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(this::toSummary)
                .toList();
        return ResponseEntity.ok(list);
    }

    @PatchMapping("/companies/{id}/status")
    @Transactional
    public ResponseEntity<CompanySummaryDto> updateStatus(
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
        return ResponseEntity.ok(toSummary(company));
    }

    @PatchMapping("/companies/{id}/plan")
    @Transactional
    public ResponseEntity<CompanySummaryDto> updatePlan(
            @PathVariable Long id,
            @RequestBody UpdateCompanyPlanRequest req) {
        ShutteringCompany company = companyRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Company not found."));
        if (req.planType() == null || req.planType().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Plan type is required.");
        }
        company.setPlanType(req.planType().trim().toUpperCase());
        company = companyRepository.save(company);
        return ResponseEntity.ok(toSummary(company));
    }

    @DeleteMapping("/companies/{id}")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteCompany(@PathVariable Long id) {
        if (!companyRepository.existsById(id)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Company not found.");
        }
        paymentRecordRepository.deleteByCompanyId(id);
        otherChargeRepository.deleteByCompanyId(id);
        challanRepository.deleteByCompanyId(id);
        invoiceRepository.deleteByCompanyId(id);
        saleInvoiceRepository.deleteByCompanyId(id);
        stockTxRepository.deleteByCompanyId(id);
        agreementRepository.deleteByCompanyId(id);
        quotationRepository.deleteByCompanyId(id);
        quotationTableConfigRepository.deleteByCompanyId(id);
        siteRepository.deleteByCompanyId(id);
        inventoryRepository.deleteByCompanyId(id);
        itemCategoryRepository.deleteByCompanyId(id);
        partyRepository.deleteByCompanyId(id);
        vendorRepository.deleteByCompanyId(id);
        staffUserRepository.deleteByCompanyId(id);
        settingsRepository.deleteByCompanyId(id);
        userRepository.deleteByCompanyId(id);
        companyRepository.deleteById(id);
        return ResponseEntity.ok(Map.of("message", "Company and its data deleted."));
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
                c.getCreatedAt()
        );
    }
}
