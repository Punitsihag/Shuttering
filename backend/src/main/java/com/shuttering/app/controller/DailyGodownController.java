package com.shuttering.app.controller;

import com.shuttering.app.dto.Dtos.*;
import com.shuttering.app.entity.AppUser;
import com.shuttering.app.entity.ShutteringCompany;
import com.shuttering.app.exception.ApiException;
import com.shuttering.app.repository.ShutteringCompanyRepository;
import com.shuttering.app.service.DailyGodownStockService;
import com.shuttering.app.service.TaskPermissionService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/company")
@RequiredArgsConstructor
public class DailyGodownController {

    private final ShutteringCompanyRepository companyRepository;
    private final DailyGodownStockService dailyGodownStockService;
    private final TaskPermissionService taskPermissionService;
    private final com.shuttering.app.service.MasterSheetSyncService masterSheetSyncService;

    @GetMapping("/godown-daily")
    public ResponseEntity<DailyStockSheetDto> getDailySheet(
            @AuthenticationPrincipal AppUser user,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        taskPermissionService.requireTask(user, TaskPermissionService.INVENTORY_VIEW);
        return ResponseEntity.ok(dailyGodownStockService.getDailySheet(requireCompany(user), date));
    }

    @PutMapping("/godown-daily")
    public ResponseEntity<DailyStockSheetDto> saveDailyEntries(
            @AuthenticationPrincipal AppUser user,
            @RequestBody SaveDailyStockRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.DAILY_STOCK_EDIT);
        return ResponseEntity.ok(dailyGodownStockService.saveDailyEntries(requireCompany(user), user, req));
    }

    @PostMapping("/godown-daily/import-chandigarh-template")
    public ResponseEntity<ChandigarhImportResultDto> importChandigarhTemplate(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.DAILY_STOCK_EDIT);
        return ResponseEntity.ok(dailyGodownStockService.importChandigarhTemplate(requireCompany(user), user));
    }

    @PostMapping("/godown-daily/import-excel")
    public ResponseEntity<ChandigarhImportResultDto> importExcelItems(
            @AuthenticationPrincipal AppUser user,
            @RequestBody BulkExcelImportRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.DAILY_STOCK_EDIT);
        return ResponseEntity.ok(dailyGodownStockService.importExcelItems(requireCompany(user), user, req));
    }

    @GetMapping("/production")
    public ResponseEntity<List<ProductionRecordDto>> listProduction(
            @AuthenticationPrincipal AppUser user,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        taskPermissionService.requireTask(user, TaskPermissionService.INVENTORY_VIEW);
        return ResponseEntity.ok(dailyGodownStockService.listProductionRecords(requireCompany(user), date));
    }

    @PostMapping("/production")
    public ResponseEntity<ProductionRecordDto> createProduction(
            @AuthenticationPrincipal AppUser user,
            @RequestBody ProductionRecordRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.PRODUCTION_MANAGE);
        ShutteringCompany company = requireCompany(user);
        ProductionRecordDto saved = dailyGodownStockService.createProductionRecord(company, user, req);
        masterSheetSyncService.syncProductionEntry(
                company, saved.id(), saved.productionDate(), saved.itemName(),
                saved.quantity(), saved.unitWeightKg(), saved.batchNo(), saved.notes());
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @DeleteMapping("/godown-daily/clear")
    public ResponseEntity<DailyStockSheetDto> clearDailyEntries(
            @AuthenticationPrincipal AppUser user,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        taskPermissionService.requireTask(user, TaskPermissionService.DAILY_STOCK_EDIT);
        return ResponseEntity.ok(dailyGodownStockService.clearDailySheet(requireCompany(user), date));
    }

    @DeleteMapping("/production/clear")
    public ResponseEntity<Map<String, String>> deleteAllProduction(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.PRODUCTION_MANAGE);
        int deleted = dailyGodownStockService.deleteAllProductionRecords(requireCompany(user), user);
        return ResponseEntity.ok(Map.of("message", "Deleted " + deleted + " production record(s) and updated godown stock."));
    }

    @DeleteMapping("/production/{id}")
    public ResponseEntity<Map<String, String>> deleteProduction(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id) {
        taskPermissionService.requireTask(user, TaskPermissionService.PRODUCTION_MANAGE);
        dailyGodownStockService.deleteProductionRecord(requireCompany(user), user, id);
        return ResponseEntity.ok(Map.of("message", "Production record removed and godown stock updated."));
    }

    private ShutteringCompany requireCompany(AppUser user) {
        if (user == null || user.getCompany() == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Company account required.");
        }
        return companyRepository.findById(user.getCompany().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Company not found."));
    }
}
