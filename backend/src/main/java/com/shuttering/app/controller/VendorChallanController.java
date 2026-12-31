package com.shuttering.app.controller;

import com.shuttering.app.entity.*;
import com.shuttering.app.exception.ApiException;
import com.shuttering.app.repository.*;
import com.shuttering.app.service.DailyGodownStockService;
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

@RestController
@RequestMapping("/api/company/vendor-challans")
@RequiredArgsConstructor
public class VendorChallanController {

    private final VendorChallanRepository vendorChallanRepo;
    private final VendorRepository vendorRepo;
    private final InventoryItemRepository inventoryRepo;
    private final ShutteringCompanyRepository companyRepo;
    private final DailyGodownStockService dailyGodownStockService;
    private final TaskPermissionService taskPermissionService;
    private final com.shuttering.app.service.VehicleDriverService vehicleDriverService;
    private final com.shuttering.app.service.MasterSheetSyncService masterSheetSyncService;

    public record VendorChallanLineReq(Long inventoryItemId, Integer quantity, BigDecimal ratePerUnit) {}

    public record VendorChallanBatchReq(
            Long vendorId,
            String vendorName,
            String challanType, // PURCHASE | RENTAL_IN | RETURN_VENDOR
            String returnSourceType,
            String challanNumber,
            LocalDate challanDate,
            String hsnCode,
            BigDecimal transportCharge,
            BigDecimal estimateValue,
            Double estimateWeight,
            String vehicleNo,
            String transporterName,
            String driverMobile,
            String ewayBillNo,
            String billToName,
            String billToAddress,
            String billToStateCode,
            String billToGstin,
            String placeOfSupplyName,
            String placeOfSupplyAddress,
            String placeOfSupplyStateCode,
            String placeOfSupplyGstin,
            String notes,
            List<VendorChallanLineReq> items
    ) {}

    public record VendorChallanUpdateReq(
            String challanNumber,
            LocalDate challanDate,
            Integer quantity,
            BigDecimal ratePerUnit,
            BigDecimal transportCharge,
            BigDecimal estimateValue,
            Double estimateWeight,
            String hsnCode,
            String vehicleNo,
            String transporterName,
            String driverMobile,
            String ewayBillNo,
            String returnSourceType,
            String billToName,
            String billToAddress,
            String billToStateCode,
            String billToGstin,
            String placeOfSupplyName,
            String placeOfSupplyAddress,
            String placeOfSupplyStateCode,
            String placeOfSupplyGstin,
            String notes
    ) {}

    public record VendorChallanDto(
            Long id,
            Long vendorId,
            String vendorName,
            Long inventoryItemId,
            String itemName,
            String challanType,
            String returnSourceType,
            String challanNumber,
            int quantity,
            BigDecimal ratePerUnit,
            BigDecimal transportCharge,
            BigDecimal estimateValue,
            Double estimateWeight,
            String hsnCode,
            String vehicleNo,
            String transporterName,
            String driverMobile,
            String ewayBillNo,
            String billToName,
            String billToAddress,
            String billToStateCode,
            String billToGstin,
            String placeOfSupplyName,
            String placeOfSupplyAddress,
            String placeOfSupplyStateCode,
            String placeOfSupplyGstin,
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

    @GetMapping
    public ResponseEntity<List<VendorChallanDto>> list(
            @AuthenticationPrincipal AppUser user,
            @RequestParam(required = false) String type) {
        taskPermissionService.requireTask(user, TaskPermissionService.VENDOR_CHALLANS_VIEW);
        Long cid = requireCompany(user).getId();
        List<VendorChallan> list = (type == null || type.isBlank() || "ALL".equalsIgnoreCase(type))
                ? vendorChallanRepo.findByCompanyIdOrderByCreatedAtDesc(cid)
                : vendorChallanRepo.findByCompanyIdAndChallanTypeOrderByCreatedAtDesc(cid, type.trim().toUpperCase());
        return ResponseEntity.ok(list.stream().map(this::toDto).toList());
    }

    @PostMapping("/batch")
    @Transactional
    public ResponseEntity<List<VendorChallanDto>> createBatch(
            @AuthenticationPrincipal AppUser user,
            @RequestBody VendorChallanBatchReq req) {
        taskPermissionService.requireTask(user, TaskPermissionService.VENDOR_CHALLANS_MANAGE);
        ShutteringCompany company = requireCompany(user);
        Long cid = company.getId();
        if (req == null || req.items() == null || req.items().isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "At least one item is required.");
        }
        String type = req.challanType() != null ? req.challanType().trim().toUpperCase() : "PURCHASE";
        if (!Set.of("PURCHASE", "RENTAL_IN", "RETURN_VENDOR").contains(type)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Type must be PURCHASE, RENTAL_IN, or RETURN_VENDOR.");
        }

        Vendor vendor = req.vendorId() != null ? vendorRepo.findByIdAndCompanyId(req.vendorId(), cid).orElse(null) : null;
        String vName = vendor != null ? vendor.getName()
                : (req.vendorName() != null && !req.vendorName().isBlank() ? req.vendorName().trim() : "Vendor");

        String challanNo = (req.challanNumber() != null && !req.challanNumber().isBlank())
                ? req.challanNumber().trim()
                : nextChallanNo(cid, type);
        LocalDate date = req.challanDate() != null ? req.challanDate() : LocalDate.now();
        String hsn = (req.hsnCode() != null && !req.hsnCode().isBlank()) ? req.hsnCode().trim() : "730890";

        List<VendorChallanDto> saved = new ArrayList<>();
        for (int i = 0; i < req.items().size(); i++) {
            VendorChallanLineReq line = req.items().get(i);
            int qty = line.quantity() != null ? line.quantity() : 0;
            if (line.inventoryItemId() == null || qty <= 0) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Each line needs a valid item and positive quantity.");
            }
            InventoryItem item = inventoryRepo.findByIdAndCompanyId(line.inventoryItemId(), cid)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Inventory item not found."));

            applyStock(company, item, type, req.returnSourceType(), qty, date, "vchallan:" + challanNo);

            VendorChallan vc = VendorChallan.builder()
                    .company(company)
                    .vendor(vendor)
                    .vendorName(vName)
                    .inventoryItem(item)
                    .challanType(type)
                    .returnSourceType(req.returnSourceType() != null ? req.returnSourceType().trim().toUpperCase() : "PURCHASE")
                    .challanNumber(challanNo)
                    .quantity(qty)
                    .ratePerUnit(line.ratePerUnit() != null ? line.ratePerUnit() : BigDecimal.ZERO)
                    .transportCharge(i == 0 && req.transportCharge() != null ? req.transportCharge() : BigDecimal.ZERO)
                    .estimateValue(req.estimateValue())
                    .estimateWeight(req.estimateWeight())
                    .hsnCode(hsn)
                    .vehicleNo(req.vehicleNo() != null ? req.vehicleNo().trim() : "")
                    .transporterName(req.transporterName() != null ? req.transporterName().trim() : "")
                    .driverMobile(req.driverMobile() != null ? req.driverMobile().trim() : "")
                    .ewayBillNo(req.ewayBillNo() != null ? req.ewayBillNo().trim() : "")
                    .billToName(req.billToName() != null ? req.billToName().trim() : "")
                    .billToAddress(req.billToAddress() != null ? req.billToAddress().trim() : "")
                    .billToStateCode(req.billToStateCode() != null ? req.billToStateCode().trim() : "")
                    .billToGstin(req.billToGstin() != null ? req.billToGstin().trim().toUpperCase() : "")
                    .placeOfSupplyName(req.placeOfSupplyName() != null ? req.placeOfSupplyName().trim() : "")
                    .placeOfSupplyAddress(req.placeOfSupplyAddress() != null ? req.placeOfSupplyAddress().trim() : "")
                    .placeOfSupplyStateCode(req.placeOfSupplyStateCode() != null ? req.placeOfSupplyStateCode().trim() : "")
                    .placeOfSupplyGstin(req.placeOfSupplyGstin() != null ? req.placeOfSupplyGstin().trim().toUpperCase() : "")
                    .notes(req.notes() != null ? req.notes().trim() : "")
                    .challanDate(date)
                    .build();
            saved.add(toDto(vendorChallanRepo.save(vc)));
        }
        vehicleDriverService.upsert(company, req.vehicleNo(), req.transporterName(), req.driverMobile());
        masterSheetSyncService.syncVendorChallanEntry(
                company, type, challanNo, date, vName,
                req.estimateWeight(), req.transportCharge(),
                req.vehicleNo(), req.transporterName(), req.driverMobile(),
                req.notes(), null, null);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @PutMapping("/{id}")
    @Transactional
    public ResponseEntity<VendorChallanDto> update(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id,
            @RequestBody VendorChallanUpdateReq req) {
        taskPermissionService.requireTask(user, TaskPermissionService.VENDOR_CHALLANS_MANAGE);
        ShutteringCompany company = requireCompany(user);
        VendorChallan vc = vendorChallanRepo.findByIdAndCompanyId(id, company.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vendor challan not found."));

        InventoryItem item = vc.getInventoryItem();
        int oldQty = vc.getQuantity();
        int newQty = (req.quantity() != null && req.quantity() > 0) ? req.quantity() : oldQty;
        LocalDate oldDate = vc.getChallanDate();
        LocalDate newDate = req.challanDate() != null ? req.challanDate() : oldDate;
        String newSource = req.returnSourceType() != null ? req.returnSourceType().trim().toUpperCase() : vc.getReturnSourceType();

        reverseStock(company, item, vc.getChallanType(), vc.getReturnSourceType(), oldQty, oldDate, "vchallan-edit:" + vc.getChallanNumber());
        applyStock(company, item, vc.getChallanType(), newSource, newQty, newDate, "vchallan-edit:" + vc.getChallanNumber());

        String oldChallanNo = vc.getChallanNumber();
        if (req.challanNumber() != null && !req.challanNumber().isBlank()) vc.setChallanNumber(req.challanNumber().trim());
        vc.setChallanDate(newDate);
        vc.setQuantity(newQty);
        vc.setReturnSourceType(newSource);
        if (req.ratePerUnit() != null) vc.setRatePerUnit(req.ratePerUnit());
        if (req.transportCharge() != null) vc.setTransportCharge(req.transportCharge());
        if (req.estimateValue() != null) vc.setEstimateValue(req.estimateValue());
        if (req.estimateWeight() != null) vc.setEstimateWeight(req.estimateWeight());
        if (req.hsnCode() != null && !req.hsnCode().isBlank()) vc.setHsnCode(req.hsnCode().trim());
        if (req.vehicleNo() != null) vc.setVehicleNo(req.vehicleNo().trim());
        if (req.transporterName() != null) vc.setTransporterName(req.transporterName().trim());
        if (req.driverMobile() != null) vc.setDriverMobile(req.driverMobile().trim());
        if (req.ewayBillNo() != null) vc.setEwayBillNo(req.ewayBillNo().trim());
        if (req.billToName() != null) vc.setBillToName(req.billToName().trim());
        if (req.billToAddress() != null) vc.setBillToAddress(req.billToAddress().trim());
        if (req.billToStateCode() != null) vc.setBillToStateCode(req.billToStateCode().trim());
        if (req.billToGstin() != null) vc.setBillToGstin(req.billToGstin().trim().toUpperCase());
        if (req.placeOfSupplyName() != null) vc.setPlaceOfSupplyName(req.placeOfSupplyName().trim());
        if (req.placeOfSupplyAddress() != null) vc.setPlaceOfSupplyAddress(req.placeOfSupplyAddress().trim());
        if (req.placeOfSupplyStateCode() != null) vc.setPlaceOfSupplyStateCode(req.placeOfSupplyStateCode().trim());
        if (req.placeOfSupplyGstin() != null) vc.setPlaceOfSupplyGstin(req.placeOfSupplyGstin().trim().toUpperCase());
        if (req.notes() != null) vc.setNotes(req.notes().trim());
        vehicleDriverService.upsert(company, vc.getVehicleNo(), vc.getTransporterName(), vc.getDriverMobile());
        masterSheetSyncService.syncVendorChallanEntry(
                company, vc.getChallanType(), vc.getChallanNumber(), vc.getChallanDate(),
                vc.getVendorName(), vc.getEstimateWeight(), vc.getTransportCharge(),
                vc.getVehicleNo(), vc.getTransporterName(), vc.getDriverMobile(),
                vc.getNotes(), oldChallanNo, oldDate);
        return ResponseEntity.ok(toDto(vendorChallanRepo.save(vc)));
    }

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<Map<String, String>> delete(@AuthenticationPrincipal AppUser user, @PathVariable Long id) {
        taskPermissionService.requireTask(user, TaskPermissionService.VENDOR_CHALLANS_MANAGE);
        ShutteringCompany company = requireCompany(user);
        VendorChallan vc = vendorChallanRepo.findByIdAndCompanyId(id, company.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vendor challan not found."));
        reverseStock(company, vc.getInventoryItem(), vc.getChallanType(), vc.getReturnSourceType(), vc.getQuantity(), vc.getChallanDate(), "vchallan-del:" + vc.getChallanNumber());
        vendorChallanRepo.delete(vc);
        return ResponseEntity.ok(Map.of("message", "Vendor challan deleted and stock restored."));
    }

    @DeleteMapping("/group")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteGroup(
            @AuthenticationPrincipal AppUser user,
            @RequestParam String challanNumber,
            @RequestParam String type) {
        taskPermissionService.requireTask(user, TaskPermissionService.VENDOR_CHALLANS_MANAGE);
        ShutteringCompany company = requireCompany(user);
        List<VendorChallan> list = vendorChallanRepo.findByCompanyIdAndChallanTypeOrderByCreatedAtDesc(company.getId(), type.trim().toUpperCase()).stream()
                .filter(v -> challanNumber.equals(v.getChallanNumber()))
                .toList();
        for (VendorChallan vc : list) {
            reverseStock(company, vc.getInventoryItem(), vc.getChallanType(), vc.getReturnSourceType(), vc.getQuantity(), vc.getChallanDate(), "vchallan-del:" + challanNumber);
            vendorChallanRepo.delete(vc);
        }
        return ResponseEntity.ok(Map.of("message", "Deleted " + list.size() + " vendor challan line(s)."));
    }

    @DeleteMapping("/clear")
    @Transactional
    public ResponseEntity<Map<String, String>> clearAll(
            @AuthenticationPrincipal AppUser user,
            @RequestParam(defaultValue = "ALL") String type) {
        taskPermissionService.requireTask(user, TaskPermissionService.VENDOR_CHALLANS_MANAGE);
        ShutteringCompany company = requireCompany(user);
        String t = type.trim().toUpperCase();
        List<VendorChallan> list = "ALL".equals(t)
                ? vendorChallanRepo.findByCompanyIdOrderByCreatedAtDesc(company.getId())
                : vendorChallanRepo.findByCompanyIdAndChallanTypeOrderByCreatedAtDesc(company.getId(), t);
        for (VendorChallan vc : list) {
            reverseStock(company, vc.getInventoryItem(), vc.getChallanType(), vc.getReturnSourceType(), vc.getQuantity(), vc.getChallanDate(), "vchallan-clear");
            vendorChallanRepo.delete(vc);
        }
        return ResponseEntity.ok(Map.of("message", "Deleted " + list.size() + " vendor challan line(s) and restored stock."));
    }

    private void applyStock(ShutteringCompany company, InventoryItem item, String type, String returnSource, int qty, LocalDate date, String actor) {
        int pre = item.getAvailableQty();
        if ("PURCHASE".equals(type)) {
            item.setAvailableQty(item.getAvailableQty() + qty);
            inventoryRepo.save(item);
            dailyGodownStockService.applyMovementDelta(company, item, date, qty, 0, 0, actor, pre);
        } else if ("RENTAL_IN".equals(type)) {
            item.setAvailableQty(item.getAvailableQty() + qty);
            item.setHiredQty(item.getHiredQty() + qty);
            inventoryRepo.save(item);
            dailyGodownStockService.applyMovementDelta(company, item, date, qty, 0, 0, actor, pre);
        } else if ("RETURN_VENDOR".equals(type)) {
            item.setAvailableQty(Math.max(0, item.getAvailableQty() - qty));
            if ("RENTAL_IN".equalsIgnoreCase(returnSource)) {
                item.setHiredQty(Math.max(0, item.getHiredQty() - qty));
            }
            inventoryRepo.save(item);
            dailyGodownStockService.applyMovementDelta(company, item, date, 0, 0, qty, actor, pre);
        }
    }

    private void reverseStock(ShutteringCompany company, InventoryItem item, String type, String returnSource, int qty, LocalDate date, String actor) {
        if (item == null || qty <= 0) return;
        int pre = item.getAvailableQty();
        if ("PURCHASE".equals(type)) {
            item.setAvailableQty(Math.max(0, item.getAvailableQty() - qty));
            inventoryRepo.save(item);
            dailyGodownStockService.applyMovementDelta(company, item, date, -qty, 0, 0, actor, pre);
        } else if ("RENTAL_IN".equals(type)) {
            item.setAvailableQty(Math.max(0, item.getAvailableQty() - qty));
            item.setHiredQty(Math.max(0, item.getHiredQty() - qty));
            inventoryRepo.save(item);
            dailyGodownStockService.applyMovementDelta(company, item, date, -qty, 0, 0, actor, pre);
        } else if ("RETURN_VENDOR".equals(type)) {
            item.setAvailableQty(item.getAvailableQty() + qty);
            if ("RENTAL_IN".equalsIgnoreCase(returnSource)) {
                item.setHiredQty(item.getHiredQty() + qty);
            }
            inventoryRepo.save(item);
            dailyGodownStockService.applyMovementDelta(company, item, date, 0, 0, -qty, actor, pre);
        }
    }

    private String nextChallanNo(Long cid, String type) {
        String prefix = switch (type) {
            case "RENTAL_IN" -> "RM-";
            case "RETURN_VENDOR" -> "IV-";
            default -> "PC-";
        };
        Set<String> existing = new HashSet<>();
        for (VendorChallan v : vendorChallanRepo.findByCompanyIdAndChallanTypeOrderByCreatedAtDesc(cid, type)) {
            if (v.getChallanNumber() != null) existing.add(v.getChallanNumber());
        }
        int seq = 1;
        while (existing.contains(prefix + String.format("%03d", seq))) seq++;
        return prefix + String.format("%03d", seq);
    }

    private VendorChallanDto toDto(VendorChallan v) {
        return new VendorChallanDto(
                v.getId(),
                v.getVendor() != null ? v.getVendor().getId() : null,
                v.getVendorName(),
                v.getInventoryItem().getId(),
                v.getInventoryItem().getItemName() != null ? v.getInventoryItem().getItemName().toUpperCase(Locale.ROOT) : "",
                v.getChallanType(),
                v.getReturnSourceType(),
                v.getChallanNumber(),
                v.getQuantity(),
                v.getRatePerUnit(),
                v.getTransportCharge(),
                v.getEstimateValue(),
                v.getEstimateWeight(),
                v.getHsnCode(),
                v.getVehicleNo(),
                v.getTransporterName(),
                v.getDriverMobile(),
                v.getEwayBillNo(),
                v.getBillToName(),
                v.getBillToAddress(),
                v.getBillToStateCode(),
                v.getBillToGstin(),
                v.getPlaceOfSupplyName(),
                v.getPlaceOfSupplyAddress(),
                v.getPlaceOfSupplyStateCode(),
                v.getPlaceOfSupplyGstin(),
                v.getNotes(),
                v.getChallanDate(),
                v.getCreatedAt()
        );
    }
}
