package com.shuttering.app.controller;

import com.shuttering.app.entity.AppUser;
import com.shuttering.app.entity.MasterSheetEntry;
import com.shuttering.app.entity.ShutteringCompany;
import com.shuttering.app.exception.ApiException;
import com.shuttering.app.repository.MasterSheetEntryRepository;
import com.shuttering.app.repository.ShutteringCompanyRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import java.io.InputStream;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/company/master-sheet")
@RequiredArgsConstructor
public class MasterSheetController {

    private final MasterSheetEntryRepository masterRepo;
    private final ShutteringCompanyRepository companyRepository;
    private final ObjectMapper objectMapper;
    private final com.shuttering.app.service.TaskPermissionService taskPermissionService;
    private final com.shuttering.app.service.VehicleDriverService vehicleDriverService;
    private final com.shuttering.app.service.MasterSheetSyncService masterSheetSyncService;

    public record MasterEntryRequest(
            String sheetMonth,
            String section,
            Integer sortOrder,
            LocalDate entryDate,
            String partyName,
            String challanNumber,
            Double kantaParchiWeight,
            String extraRef,
            String tptName,
            String builtyNumber,
            String paymentStatus,
            String paymentMethod,
            String vehicleNumber,
            String driverName,
            String driverNumber,
            String remarks,
            BigDecimal actualAmount,
            BigDecimal haulting,
            BigDecimal cartageFromParty,
            BigDecimal cartageFromSkywinn,
            String material,
            Double qty,
            String unit,
            Double wtPerPcs,
            Double loadingCount,
            Double unloadingCount
    ) {}

    public record MasterEntryDto(
            Long id,
            String sheetMonth,
            String section,
            Integer sortOrder,
            LocalDate entryDate,
            String partyName,
            String challanNumber,
            Double kantaParchiWeight,
            String extraRef,
            String tptName,
            String builtyNumber,
            String paymentStatus,
            String paymentMethod,
            String vehicleNumber,
            String driverName,
            String driverNumber,
            String remarks,
            BigDecimal actualAmount,
            BigDecimal haulting,
            BigDecimal cartageFromParty,
            BigDecimal cartageFromSkywinn,
            String material,
            Double qty,
            String unit,
            Double wtPerPcs,
            Double loadingCount,
            Double unloadingCount,
            Instant createdAt
    ) {}

    private ShutteringCompany requireCompany(AppUser user) {
        if (user == null || user.getCompany() == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Company workspace required.");
        }
        return companyRepository.findById(user.getCompany().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Company not found."));
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> list(
            @AuthenticationPrincipal AppUser user,
            @RequestParam(required = false) String month) {
        taskPermissionService.requireTask(user, com.shuttering.app.service.TaskPermissionService.MASTER_DATA_VIEW);
        ShutteringCompany company = requireCompany(user);
        String defaultMonth = com.shuttering.app.service.MasterSheetSyncService.toMonth(LocalDate.now());
        String targetMonth = (month == null || month.isBlank()) ? defaultMonth : month.trim();
        List<String> months = masterSheetSyncService.listAllMonthsFromStart(company.getId(), targetMonth);
        List<MasterEntryDto> entries = masterRepo
                .findByCompanyIdAndSheetMonthOrderBySectionAscSortOrderAscIdAsc(company.getId(), targetMonth)
                .stream()
                .map(this::toDto)
                .toList();
        return ResponseEntity.ok(Map.of(
                "month", targetMonth,
                "months", months,
                "entries", entries
        ));
    }

    @PostMapping("/sync-all")
    @Transactional
    public ResponseEntity<Map<String, Object>> syncAll(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, com.shuttering.app.service.TaskPermissionService.MASTER_DATA_MANAGE);
        ShutteringCompany company = requireCompany(user);
        return ResponseEntity.ok(masterSheetSyncService.syncAllExisting(company));
    }

    @PostMapping
    @Transactional
    public ResponseEntity<MasterEntryDto> create(
            @AuthenticationPrincipal AppUser user,
            @RequestBody MasterEntryRequest req) {
        taskPermissionService.requireTask(user, com.shuttering.app.service.TaskPermissionService.MASTER_DATA_MANAGE);
        ShutteringCompany company = requireCompany(user);
        if (req == null || req.section() == null || req.section().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Section is required.");
        }
        String month = (req.sheetMonth() == null || req.sheetMonth().isBlank()) ? "2026-11" : req.sheetMonth().trim();
        String section = req.section().trim().toUpperCase();
        int nextOrder = req.sortOrder() != null ? req.sortOrder()
                : masterRepo.findByCompanyIdAndSheetMonthAndSectionOrderBySortOrderAscIdAsc(company.getId(), month, section).size() + 1;

        MasterSheetEntry e = MasterSheetEntry.builder()
                .company(company)
                .sheetMonth(month)
                .section(section)
                .sortOrder(nextOrder)
                .build();
        applyFields(e, req);
        vehicleDriverService.upsert(company, e.getVehicleNumber(), e.getDriverName(), e.getDriverNumber());
        return ResponseEntity.status(HttpStatus.CREATED).body(toDto(masterRepo.save(e)));
    }

    @PutMapping("/{id}")
    @Transactional
    public ResponseEntity<MasterEntryDto> update(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id,
            @RequestBody MasterEntryRequest req) {
        taskPermissionService.requireTask(user, com.shuttering.app.service.TaskPermissionService.MASTER_DATA_MANAGE);
        ShutteringCompany company = requireCompany(user);
        MasterSheetEntry e = masterRepo.findByIdAndCompanyId(id, company.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Master sheet entry not found."));
        if (req.sheetMonth() != null && !req.sheetMonth().isBlank()) e.setSheetMonth(req.sheetMonth().trim());
        if (req.section() != null && !req.section().isBlank()) e.setSection(req.section().trim().toUpperCase());
        if (req.sortOrder() != null) e.setSortOrder(req.sortOrder());
        applyFields(e, req);
        vehicleDriverService.upsert(company, e.getVehicleNumber(), e.getDriverName(), e.getDriverNumber());
        return ResponseEntity.ok(toDto(masterRepo.save(e)));
    }

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<Map<String, String>> delete(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id) {
        taskPermissionService.requireTask(user, com.shuttering.app.service.TaskPermissionService.MASTER_DATA_MANAGE);
        ShutteringCompany company = requireCompany(user);
        MasterSheetEntry e = masterRepo.findByIdAndCompanyId(id, company.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Master sheet entry not found."));
        masterRepo.delete(e);
        return ResponseEntity.ok(Map.of("message", "Entry deleted."));
    }

    @DeleteMapping("/section")
    @Transactional
    public ResponseEntity<Map<String, String>> clearSection(
            @AuthenticationPrincipal AppUser user,
            @RequestParam String month,
            @RequestParam String section) {
        taskPermissionService.requireTask(user, com.shuttering.app.service.TaskPermissionService.MASTER_DATA_MANAGE);
        ShutteringCompany company = requireCompany(user);
        masterRepo.deleteByCompanyIdAndSheetMonthAndSection(company.getId(), month.trim(), section.trim().toUpperCase());
        return ResponseEntity.ok(Map.of("message", "Section cleared."));
    }

    @DeleteMapping("/month")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteMonth(
            @AuthenticationPrincipal AppUser user,
            @RequestParam String month) {
        taskPermissionService.requireTask(user, com.shuttering.app.service.TaskPermissionService.MASTER_DATA_MANAGE);
        ShutteringCompany company = requireCompany(user);
        masterRepo.deleteByCompanyIdAndSheetMonth(company.getId(), month.trim());
        return ResponseEntity.ok(Map.of("message", "Month deleted."));
    }

    @PostMapping("/import-november")
    @Transactional
    public ResponseEntity<Map<String, Object>> importNovember(
            @AuthenticationPrincipal AppUser user,
            @RequestParam(required = false, defaultValue = "2026-11") String month,
            @RequestParam(required = false, defaultValue = "false") boolean replace) {
        taskPermissionService.requireTask(user, com.shuttering.app.service.TaskPermissionService.MASTER_DATA_MANAGE);
        ShutteringCompany company = requireCompany(user);
        String targetMonth = (month == null || month.isBlank()) ? "2026-11" : month.trim();
        if (replace) {
            masterRepo.deleteByCompanyIdAndSheetMonth(company.getId(), targetMonth);
        } else if (masterRepo.countByCompanyIdAndSheetMonth(company.getId(), targetMonth) > 0) {
            return ResponseEntity.ok(Map.of("imported", 0, "message", "Month already has entries."));
        }

        List<MasterEntryRequest> seedRows;
        try (InputStream is = new ClassPathResource("november_master_sheet.json").getInputStream()) {
            seedRows = objectMapper.readValue(is, new TypeReference<List<MasterEntryRequest>>() {});
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to load November Master Sheet seed: " + ex.getMessage());
        }

        List<MasterSheetEntry> toSave = new ArrayList<>(seedRows.size());
        for (MasterEntryRequest r : seedRows) {
            MasterSheetEntry e = MasterSheetEntry.builder()
                    .company(company)
                    .sheetMonth(targetMonth)
                    .section(r.section())
                    .sortOrder(r.sortOrder() != null ? r.sortOrder() : 0)
                    .build();
            applyFields(e, r);
            toSave.add(e);
        }
        masterRepo.saveAll(toSave);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "imported", toSave.size(),
                "month", targetMonth,
                "message", "Imported " + toSave.size() + " rows from NOVEMBER_MASTER_SHEET.xlsx"
        ));
    }

    private void applyFields(MasterSheetEntry e, MasterEntryRequest r) {
        if (r.entryDate() != null) e.setEntryDate(r.entryDate());
        if (r.partyName() != null) e.setPartyName(r.partyName().trim());
        if (r.challanNumber() != null) e.setChallanNumber(r.challanNumber().trim());
        if (r.kantaParchiWeight() != null) e.setKantaParchiWeight(r.kantaParchiWeight());
        if (r.extraRef() != null) e.setExtraRef(r.extraRef().trim());
        if (r.tptName() != null) e.setTptName(r.tptName().trim());
        if (r.builtyNumber() != null) e.setBuiltyNumber(r.builtyNumber().trim());
        if (r.paymentStatus() != null) e.setPaymentStatus(r.paymentStatus().trim());
        if (r.paymentMethod() != null) e.setPaymentMethod(r.paymentMethod().trim());
        if (r.vehicleNumber() != null) e.setVehicleNumber(r.vehicleNumber().trim());
        if (r.driverName() != null) e.setDriverName(r.driverName().trim());
        if (r.driverNumber() != null) e.setDriverNumber(r.driverNumber().trim());
        if (r.remarks() != null) e.setRemarks(r.remarks().trim());
        if (r.actualAmount() != null) e.setActualAmount(r.actualAmount());
        if (r.haulting() != null) e.setHaulting(r.haulting());
        if (r.cartageFromParty() != null) e.setCartageFromParty(r.cartageFromParty());
        if (r.cartageFromSkywinn() != null) e.setCartageFromSkywinn(r.cartageFromSkywinn());
        if (r.material() != null) e.setMaterial(r.material().trim().toUpperCase(Locale.ROOT));
        if (r.qty() != null) e.setQty(r.qty());
        if (r.unit() != null) e.setUnit(r.unit().trim());
        if (r.wtPerPcs() != null) e.setWtPerPcs(r.wtPerPcs());
        if (r.loadingCount() != null) e.setLoadingCount(r.loadingCount());
        if (r.unloadingCount() != null) e.setUnloadingCount(r.unloadingCount());
    }

    private MasterEntryDto toDto(MasterSheetEntry e) {
        return new MasterEntryDto(
                e.getId(), e.getSheetMonth(), e.getSection(), e.getSortOrder(), e.getEntryDate(),
                e.getPartyName(), e.getChallanNumber(), e.getKantaParchiWeight(), e.getExtraRef(),
                e.getTptName(), e.getBuiltyNumber(), e.getPaymentStatus(), e.getPaymentMethod(),
                e.getVehicleNumber(), e.getDriverName(), e.getDriverNumber(), e.getRemarks(),
                e.getActualAmount(), e.getHaulting(), e.getCartageFromParty(), e.getCartageFromSkywinn(),
                e.getMaterial() != null ? e.getMaterial().toUpperCase(Locale.ROOT) : null,
                e.getQty(), e.getUnit(), e.getWtPerPcs(),
                e.getLoadingCount(), e.getUnloadingCount(), e.getCreatedAt()
        );
    }
}
