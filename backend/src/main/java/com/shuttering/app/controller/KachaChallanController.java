package com.shuttering.app.controller;

import com.shuttering.app.entity.AppUser;
import com.shuttering.app.entity.KachaChallan;
import com.shuttering.app.entity.ShutteringCompany;
import com.shuttering.app.exception.ApiException;
import com.shuttering.app.repository.KachaChallanRepository;
import com.shuttering.app.repository.ShutteringCompanyRepository;
import com.shuttering.app.service.TaskPermissionService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

/**
 * Fully isolated REST API for Kacha Challans (ISSUE & RECEIVE).
 * STRICTLY does NOT modify InventoryItem stock, DailyGodownStock, MasterSheet, or SiteAccount balances.
 */
@RestController
@RequestMapping("/api/company/kacha-challans")
@RequiredArgsConstructor
public class KachaChallanController {

    private final KachaChallanRepository kachaRepo;
    private final ShutteringCompanyRepository companyRepo;
    private final TaskPermissionService taskPermissionService;

    public record KachaLineReq(Long inventoryItemId, String itemName, Integer quantity, Integer excessQuantity, BigDecimal ratePerDay) {}

    public record KachaBatchReq(
            Long siteId,
            String partyName,
            String siteName,
            String type,
            String challanNumber,
            LocalDate challanDate,
            String hsnCode,
            BigDecimal transportCharge,
            BigDecimal advanceOrDeposit,
            BigDecimal estimateValue,
            Double estimateWeight,
            String vehicleNo,
            String transporterName,
            String driverMobile,
            String ewayBillNo,
            String placeOfSupplyName,
            String placeOfSupplyAddress,
            String placeOfSupplyStateCode,
            String placeOfSupplyGstin,
            String timeSlot,
            String notes,
            List<KachaLineReq> items
    ) {}

    public record KachaUpdateReq(
            Long siteId,
            String partyName,
            String siteName,
            String challanNumber,
            LocalDate challanDate,
            String itemName,
            Integer quantity,
            Integer excessQuantity,
            BigDecimal ratePerDay,
            BigDecimal transportCharge,
            BigDecimal advanceOrDeposit,
            BigDecimal estimateValue,
            Double estimateWeight,
            String hsnCode,
            String vehicleNo,
            String transporterName,
            String driverMobile,
            String ewayBillNo,
            String placeOfSupplyName,
            String placeOfSupplyAddress,
            String placeOfSupplyStateCode,
            String placeOfSupplyGstin,
            String timeSlot,
            String notes
    ) {}

    public record KachaChallanDto(
            Long id,
            Long siteId,
            String partyName,
            String siteName,
            Long inventoryItemId,
            String itemName,
            String challanNumber,
            String type,
            int quantity,
            Integer excessQuantity,
            BigDecimal ratePerDay,
            BigDecimal transportCharge,
            BigDecimal advanceOrDeposit,
            BigDecimal estimateValue,
            Double estimateWeight,
            String hsnCode,
            String vehicleNo,
            String transporterName,
            String driverMobile,
            String ewayBillNo,
            String placeOfSupplyName,
            String placeOfSupplyAddress,
            String placeOfSupplyStateCode,
            String placeOfSupplyGstin,
            String timeSlot,
            String notes,
            LocalDate challanDate,
            Instant createdAt
    ) {}

    private ShutteringCompany requireCompany(AppUser user) {
        if (user == null || user.getCompany() == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Company workspace required.");
        }
        return companyRepo.findById(user.getCompany().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Company not found."));
    }

    private KachaChallanDto toDto(KachaChallan c) {
        return new KachaChallanDto(
                c.getId(),
                c.getSiteId(),
                c.getPartyName(),
                c.getSiteName(),
                c.getInventoryItemId(),
                c.getItemName() != null ? c.getItemName().toUpperCase() : "",
                c.getChallanNumber(),
                c.getType(),
                c.getQuantity(),
                c.getExcessQuantity(),
                c.getRatePerDay(),
                c.getTransportCharge(),
                c.getAdvanceOrDeposit(),
                c.getEstimateValue(),
                c.getEstimateWeight(),
                (c.getHsnCode() != null && !c.getHsnCode().isBlank()) ? c.getHsnCode() : "730890",
                c.getVehicleNo(),
                c.getTransporterName(),
                c.getDriverMobile(),
                c.getEwayBillNo(),
                c.getPlaceOfSupplyName(),
                c.getPlaceOfSupplyAddress(),
                c.getPlaceOfSupplyStateCode(),
                c.getPlaceOfSupplyGstin(),
                c.getTimeSlot(),
                c.getNotes(),
                c.getChallanDate(),
                c.getCreatedAt()
        );
    }

    private String nextChallanNo(Long cid, String type) {
        String prefix = "RECEIVE".equalsIgnoreCase(type) ? "RH" : "IH";
        List<KachaChallan> existing = kachaRepo.findByCompanyIdAndTypeOrderByCreatedAtDesc(cid, type);
        int max = 0;
        for (KachaChallan c : existing) {
            String no = c.getChallanNumber();
            if (no == null) continue;
            String digits = no.replaceAll("[^0-9]", "");
            if (!digits.isEmpty()) {
                try {
                    max = Math.max(max, Integer.parseInt(digits));
                } catch (NumberFormatException ignored) {}
            }
        }
        return String.format("%s-%03d", prefix, max + 1);
    }

    @GetMapping
    public ResponseEntity<List<KachaChallanDto>> list(
            @AuthenticationPrincipal AppUser user,
            @RequestParam(required = false) String type) {
        taskPermissionService.requireTask(user, TaskPermissionService.KACHA_CHALLAN_VIEW);
        Long cid = requireCompany(user).getId();
        List<KachaChallan> rows = (type == null || type.isBlank() || "ALL".equalsIgnoreCase(type))
                ? kachaRepo.findByCompanyIdOrderByCreatedAtDesc(cid)
                : kachaRepo.findByCompanyIdAndTypeOrderByCreatedAtDesc(cid, type.trim().toUpperCase());
        return ResponseEntity.ok(rows.stream().map(this::toDto).toList());
    }

    @PostMapping("/batch")
    @Transactional
    public ResponseEntity<List<KachaChallanDto>> createBatch(
            @AuthenticationPrincipal AppUser user,
            @RequestBody KachaBatchReq req) {
        taskPermissionService.requireTask(user, TaskPermissionService.KACHA_CHALLAN_MANAGE);
        ShutteringCompany company = requireCompany(user);
        Long cid = company.getId();
        if (req == null || req.items() == null || req.items().isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "At least one item is required.");
        }
        String type = req.type() != null ? req.type().trim().toUpperCase() : "ISSUE";
        if (!Set.of("ISSUE", "RECEIVE").contains(type)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Type must be ISSUE or RECEIVE.");
        }
        String challanNo = (req.challanNumber() != null && !req.challanNumber().isBlank())
                ? req.challanNumber().trim()
                : nextChallanNo(cid, type);
        LocalDate date = req.challanDate() != null ? req.challanDate() : LocalDate.now();
        String hsn = (req.hsnCode() != null && !req.hsnCode().isBlank()) ? req.hsnCode().trim() : "730890";

        List<KachaChallanDto> saved = new ArrayList<>();
        for (int i = 0; i < req.items().size(); i++) {
            KachaLineReq line = req.items().get(i);
            int qty = line.quantity() != null ? line.quantity() : 0;
            String itemName = line.itemName() != null ? line.itemName().trim().toUpperCase() : "";
            if (itemName.isEmpty() || qty <= 0) {
                continue;
            }
            KachaChallan entity = KachaChallan.builder()
                    .company(company)
                    .siteId(req.siteId())
                    .partyName(req.partyName())
                    .siteName(req.siteName())
                    .inventoryItemId(line.inventoryItemId())
                    .itemName(itemName)
                    .challanNumber(challanNo)
                    .type(type)
                    .quantity(qty)
                    .excessQuantity(line.excessQuantity() != null && line.excessQuantity() > 0 ? line.excessQuantity() : 0)
                    .ratePerDay(line.ratePerDay() != null ? line.ratePerDay() : BigDecimal.ZERO)
                    .transportCharge(i == 0 && req.transportCharge() != null ? req.transportCharge() : BigDecimal.ZERO)
                    .advanceOrDeposit(i == 0 ? req.advanceOrDeposit() : null)
                    .estimateValue(i == 0 ? req.estimateValue() : null)
                    .estimateWeight(i == 0 ? req.estimateWeight() : null)
                    .hsnCode(hsn)
                    .vehicleNo(req.vehicleNo())
                    .transporterName(req.transporterName())
                    .driverMobile(req.driverMobile())
                    .ewayBillNo(req.ewayBillNo())
                    .placeOfSupplyName(req.placeOfSupplyName())
                    .placeOfSupplyAddress(req.placeOfSupplyAddress())
                    .placeOfSupplyStateCode(req.placeOfSupplyStateCode())
                    .placeOfSupplyGstin(req.placeOfSupplyGstin())
                    .timeSlot(req.timeSlot())
                    .notes(req.notes())
                    .challanDate(date)
                    .build();
            saved.add(toDto(kachaRepo.save(entity)));
        }
        if (saved.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "No valid item lines provided.");
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @PutMapping("/{id}")
    @Transactional
    public ResponseEntity<KachaChallanDto> update(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id,
            @RequestBody KachaUpdateReq req) {
        taskPermissionService.requireTask(user, TaskPermissionService.KACHA_CHALLAN_MANAGE);
        Long cid = requireCompany(user).getId();
        KachaChallan c = kachaRepo.findByIdAndCompanyId(id, cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Kacha challan row not found."));
        if (req.siteId() != null) c.setSiteId(req.siteId());
        if (req.partyName() != null) c.setPartyName(req.partyName());
        if (req.siteName() != null) c.setSiteName(req.siteName());
        if (req.challanNumber() != null && !req.challanNumber().isBlank()) c.setChallanNumber(req.challanNumber().trim());
        if (req.challanDate() != null) c.setChallanDate(req.challanDate());
        if (req.itemName() != null && !req.itemName().isBlank()) c.setItemName(req.itemName().trim().toUpperCase());
        if (req.quantity() != null && req.quantity() > 0) c.setQuantity(req.quantity());
        if (req.excessQuantity() != null) c.setExcessQuantity(Math.max(0, req.excessQuantity()));
        if (req.ratePerDay() != null) c.setRatePerDay(req.ratePerDay());
        if (req.transportCharge() != null) c.setTransportCharge(req.transportCharge());
        if (req.advanceOrDeposit() != null) c.setAdvanceOrDeposit(req.advanceOrDeposit());
        c.setEstimateValue(req.estimateValue());
        c.setEstimateWeight(req.estimateWeight());
        c.setHsnCode(req.hsnCode() != null && !req.hsnCode().isBlank() ? req.hsnCode().trim() : "730890");
        if (req.vehicleNo() != null) c.setVehicleNo(req.vehicleNo());
        if (req.transporterName() != null) c.setTransporterName(req.transporterName());
        if (req.driverMobile() != null) c.setDriverMobile(req.driverMobile());
        if (req.ewayBillNo() != null) c.setEwayBillNo(req.ewayBillNo());
        if (req.placeOfSupplyName() != null) c.setPlaceOfSupplyName(req.placeOfSupplyName());
        if (req.placeOfSupplyAddress() != null) c.setPlaceOfSupplyAddress(req.placeOfSupplyAddress());
        if (req.placeOfSupplyStateCode() != null) c.setPlaceOfSupplyStateCode(req.placeOfSupplyStateCode());
        if (req.placeOfSupplyGstin() != null) c.setPlaceOfSupplyGstin(req.placeOfSupplyGstin());
        if (req.timeSlot() != null) c.setTimeSlot(req.timeSlot());
        if (req.notes() != null) c.setNotes(req.notes());
        return ResponseEntity.ok(toDto(kachaRepo.save(c)));
    }

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteOne(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id) {
        taskPermissionService.requireTask(user, TaskPermissionService.KACHA_CHALLAN_MANAGE);
        Long cid = requireCompany(user).getId();
        KachaChallan c = kachaRepo.findByIdAndCompanyId(id, cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Kacha challan row not found."));
        kachaRepo.delete(c);
        return ResponseEntity.ok(Map.of("message", "Kacha challan item deleted."));
    }

    @DeleteMapping("/group")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteGroup(
            @AuthenticationPrincipal AppUser user,
            @RequestParam String challanNumber,
            @RequestParam(defaultValue = "ISSUE") String type) {
        taskPermissionService.requireTask(user, TaskPermissionService.KACHA_CHALLAN_MANAGE);
        Long cid = requireCompany(user).getId();
        kachaRepo.deleteByCompanyIdAndChallanNumberAndType(cid, challanNumber.trim(), type.trim().toUpperCase());
        return ResponseEntity.ok(Map.of("message", "Kacha challan " + challanNumber + " deleted."));
    }

    @DeleteMapping("/clear")
    @Transactional
    public ResponseEntity<Map<String, String>> clear(
            @AuthenticationPrincipal AppUser user,
            @RequestParam(defaultValue = "ALL") String type) {
        taskPermissionService.requireTask(user, TaskPermissionService.KACHA_CHALLAN_MANAGE);
        Long cid = requireCompany(user).getId();
        String norm = type.trim().toUpperCase();
        if ("ISSUE".equals(norm) || "RECEIVE".equals(norm)) {
            kachaRepo.deleteByCompanyIdAndType(cid, norm);
        } else {
            kachaRepo.deleteByCompanyId(cid);
        }
        return ResponseEntity.ok(Map.of("message", "Cleared kacha challans (" + norm + ")."));
    }
}
