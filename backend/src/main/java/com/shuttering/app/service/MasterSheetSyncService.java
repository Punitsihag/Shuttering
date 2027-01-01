package com.shuttering.app.service;

import com.shuttering.app.entity.Challan;
import com.shuttering.app.entity.ChallanType;
import com.shuttering.app.entity.MasterSheetEntry;
import com.shuttering.app.entity.ProductionRecord;
import com.shuttering.app.entity.ShutteringCompany;
import com.shuttering.app.entity.VendorChallan;
import com.shuttering.app.repository.ChallanRepository;
import com.shuttering.app.repository.MasterSheetEntryRepository;
import com.shuttering.app.repository.ProductionRecordRepository;
import com.shuttering.app.repository.VendorChallanRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
@RequiredArgsConstructor
public class MasterSheetSyncService {

    private static final DateTimeFormatter YM_FMT = DateTimeFormatter.ofPattern("yyyy-MM");

    private final MasterSheetEntryRepository masterRepo;
    private final ChallanRepository challanRepo;
    private final VendorChallanRepository vendorChallanRepo;
    private final ProductionRecordRepository productionRepo;

    public static String toMonth(LocalDate date) {
        LocalDate d = date != null ? date : LocalDate.now();
        return d.format(YM_FMT);
    }

    public static String mapPartyChallanSection(ChallanType type) {
        if (type == null) return null;
        return switch (type) {
            case ISSUE -> "ISSUE_MASTER";
            case RECEIVE -> "RETURN_MASTER";
            default -> null;
        };
    }

    public static String mapVendorChallanSection(String challanType) {
        if (challanType == null) return null;
        return switch (challanType.trim().toUpperCase(Locale.ROOT)) {
            case "PURCHASE" -> "PURCHASE";
            case "RENTAL_IN" -> "RENTAL_MATERIAL";
            case "RETURN_VENDOR" -> "ONE_SIDED";
            default -> null;
        };
    }

    private static String safeTrim(String v) {
        return v == null ? "" : v.trim();
    }

    private static String safeUpper(String v) {
        return v == null ? "" : v.trim().toUpperCase(Locale.ROOT);
    }

    /**
     * Upserts a single Master Sheet row for a Party Challan (ISSUE -> ISSUE_MASTER, RECEIVE -> RETURN_MASTER).
     * Never overwrites manually filled Master Sheet fields like tptName, builtyNumber, actualAmount, haulting, or paymentStatus.
     */
    @Transactional
    public boolean syncChallanEntry(
            ShutteringCompany company,
            ChallanType type,
            String challanNumber,
            LocalDate challanDate,
            String partyName,
            Double kantaWeight,
            BigDecimal cartage,
            String vehicleNo,
            String driverName,
            String driverMobile,
            String notes,
            String previousChallanNumber,
            LocalDate previousDate
    ) {
        String section = mapPartyChallanSection(type);
        if (company == null || section == null || safeTrim(challanNumber).isEmpty()) return false;

        LocalDate date = challanDate != null ? challanDate : LocalDate.now();
        String targetMonth = toMonth(date);
        String cleanNo = safeTrim(challanNumber);
        boolean isIssue = "ISSUE_MASTER".equals(section);

        Optional<MasterSheetEntry> existingOpt = findExisting(
                company.getId(), targetMonth, section, cleanNo, previousDate, previousChallanNumber);

        return upsertChallanRow(
                existingOpt,
                company,
                targetMonth,
                section,
                date,
                safeUpper(partyName),
                cleanNo,
                kantaWeight,
                isIssue ? cartage : BigDecimal.ZERO,
                isIssue ? BigDecimal.ZERO : cartage,
                safeUpper(vehicleNo),
                safeUpper(driverName),
                safeTrim(driverMobile),
                safeTrim(notes),
                isIssue ? "PENDING" : "NA",
                isIssue ? "IN MONTHLY BILL" : ""
        );
    }

    @Transactional
    public void deleteChallanEntry(Long companyId, ChallanType type, String challanNumber, LocalDate challanDate) {
        String section = mapPartyChallanSection(type);
        if (companyId == null || section == null || safeTrim(challanNumber).isEmpty()) return;
        String targetMonth = toMonth(challanDate);
        String cleanNo = safeTrim(challanNumber);
        masterRepo.findFirstByCompanyIdAndSheetMonthAndSectionAndChallanNumberIgnoreCase(
                companyId, targetMonth, section, cleanNo
        ).ifPresent(masterRepo::delete);
    }

    /**
     * Upserts a single Master Sheet row for a Vendor Challan (PURCHASE, RENTAL_MATERIAL, ONE_SIDED).
     */
    @Transactional
    public boolean syncVendorChallanEntry(
            ShutteringCompany company,
            String challanType,
            String challanNumber,
            LocalDate challanDate,
            String vendorName,
            Double kantaWeight,
            BigDecimal cartage,
            String vehicleNo,
            String driverName,
            String driverMobile,
            String notes,
            String previousChallanNumber,
            LocalDate previousDate
    ) {
        String section = mapVendorChallanSection(challanType);
        if (company == null || section == null || safeTrim(challanNumber).isEmpty()) return false;

        LocalDate date = challanDate != null ? challanDate : LocalDate.now();
        String targetMonth = toMonth(date);
        String cleanNo = safeTrim(challanNumber);

        Optional<MasterSheetEntry> existingOpt = findExisting(
                company.getId(), targetMonth, section, cleanNo, previousDate, previousChallanNumber);

        return upsertChallanRow(
                existingOpt,
                company,
                targetMonth,
                section,
                date,
                safeUpper(vendorName),
                cleanNo,
                kantaWeight,
                BigDecimal.ZERO,
                cartage,
                safeUpper(vehicleNo),
                safeUpper(driverName),
                safeTrim(driverMobile),
                safeTrim(notes),
                "",
                ""
        );
    }

    @Transactional
    public boolean syncProductionEntry(
            ShutteringCompany company,
            Long productionId,
            LocalDate productionDate,
            String itemName,
            int quantity,
            double unitWeightKg,
            String batchNo,
            String notes
    ) {
        if (company == null || productionId == null || safeTrim(itemName).isEmpty()) return false;
        LocalDate date = productionDate != null ? productionDate : LocalDate.now();
        String targetMonth = toMonth(date);
        String ref = "PROD-" + productionId;

        Optional<MasterSheetEntry> existingOpt = masterRepo
                .findFirstByCompanyIdAndSectionAndExtraRefIgnoreCase(company.getId(), "PRODUCTION_REPORT", ref);

        if (existingOpt.isPresent()) {
            MasterSheetEntry e = existingOpt.get();
            e.setSheetMonth(targetMonth);
            e.setEntryDate(date);
            e.setMaterial(safeUpper(itemName));
            e.setQty((double) quantity);
            e.setUnit("PCS");
            e.setWtPerPcs(unitWeightKg);
            if (!safeTrim(notes).isEmpty()) e.setRemarks(safeTrim(notes));
            masterRepo.save(e);
            return false;
        }

        int nextOrder = masterRepo
                .findByCompanyIdAndSheetMonthAndSectionOrderBySortOrderAscIdAsc(company.getId(), targetMonth, "PRODUCTION_REPORT")
                .size() + 1;
        MasterSheetEntry created = MasterSheetEntry.builder()
                .company(company)
                .sheetMonth(targetMonth)
                .section("PRODUCTION_REPORT")
                .sortOrder(nextOrder)
                .entryDate(date)
                .extraRef(ref)
                .material(safeUpper(itemName))
                .qty((double) quantity)
                .unit("PCS")
                .wtPerPcs(unitWeightKg)
                .remarks(!safeTrim(notes).isEmpty() ? safeTrim(notes) : safeTrim(batchNo))
                .build();
        masterRepo.save(created);
        return true;
    }

    private Optional<MasterSheetEntry> findExisting(
            Long companyId,
            String targetMonth,
            String section,
            String cleanNo,
            LocalDate previousDate,
            String previousChallanNumber
    ) {
        Optional<MasterSheetEntry> found = masterRepo
                .findFirstByCompanyIdAndSheetMonthAndSectionAndChallanNumberIgnoreCase(
                        companyId, targetMonth, section, cleanNo);
        if (found.isPresent()) return found;

        if (previousDate != null || (previousChallanNumber != null && !previousChallanNumber.isBlank())) {
            String oldMonth = previousDate != null ? toMonth(previousDate) : targetMonth;
            String oldNo = !safeTrim(previousChallanNumber).isEmpty() ? safeTrim(previousChallanNumber) : cleanNo;
            return masterRepo.findFirstByCompanyIdAndSheetMonthAndSectionAndChallanNumberIgnoreCase(
                    companyId, oldMonth, section, oldNo);
        }
        return Optional.empty();
    }

    private boolean upsertChallanRow(
            Optional<MasterSheetEntry> existingOpt,
            ShutteringCompany company,
            String targetMonth,
            String section,
            LocalDate date,
            String partyName,
            String challanNo,
            Double kantaWeight,
            BigDecimal cartageFromParty,
            BigDecimal cartageFromSkywinn,
            String vehicleNo,
            String driverName,
            String driverMobile,
            String notes,
            String defaultStatus,
            String defaultMethod
    ) {
        if (existingOpt.isPresent()) {
            MasterSheetEntry e = existingOpt.get();
            e.setSheetMonth(targetMonth);
            e.setEntryDate(date);
            e.setChallanNumber(challanNo);
            if (!partyName.isEmpty()) e.setPartyName(partyName);
            if (kantaWeight != null && kantaWeight > 0) e.setKantaParchiWeight(kantaWeight);
            if (cartageFromParty != null && cartageFromParty.compareTo(BigDecimal.ZERO) > 0) {
                e.setCartageFromParty(cartageFromParty);
            }
            if (cartageFromSkywinn != null && cartageFromSkywinn.compareTo(BigDecimal.ZERO) > 0) {
                e.setCartageFromSkywinn(cartageFromSkywinn);
            }
            if (!vehicleNo.isEmpty()) e.setVehicleNumber(vehicleNo);
            if (!driverName.isEmpty()) e.setDriverName(driverName);
            if (!driverMobile.isEmpty()) e.setDriverNumber(driverMobile);
            if (!notes.isEmpty() && (e.getRemarks() == null || e.getRemarks().isBlank())) {
                e.setRemarks(notes);
            }
            masterRepo.save(e);
            return false;
        }

        int nextOrder = masterRepo
                .findByCompanyIdAndSheetMonthAndSectionOrderBySortOrderAscIdAsc(company.getId(), targetMonth, section)
                .size() + 1;

        MasterSheetEntry created = MasterSheetEntry.builder()
                .company(company)
                .sheetMonth(targetMonth)
                .section(section)
                .sortOrder(nextOrder)
                .entryDate(date)
                .partyName(partyName)
                .challanNumber(challanNo)
                .kantaParchiWeight(kantaWeight != null && kantaWeight > 0 ? kantaWeight : 0.0)
                .cartageFromParty(cartageFromParty != null ? cartageFromParty : BigDecimal.ZERO)
                .cartageFromSkywinn(cartageFromSkywinn != null ? cartageFromSkywinn : BigDecimal.ZERO)
                .vehicleNumber(vehicleNo)
                .driverName(driverName)
                .driverNumber(driverMobile)
                .paymentStatus(defaultStatus)
                .paymentMethod(defaultMethod)
                .remarks(notes)
                .build();
        masterRepo.save(created);
        return true;
    }

    /**
     * Returns all Master Sheet months from the earliest recorded data (or start of current FY: April)
     * through the current month and any future-dated records, sorted newest first.
     */
    @Transactional(readOnly = true)
    public List<String> listAllMonthsFromStart(Long companyId, String includeMonth) {
        TreeSet<String> all = new TreeSet<>(Comparator.reverseOrder());
        all.addAll(masterRepo.findDistinctMonthsByCompanyId(companyId));

        LocalDate today = LocalDate.now();
        int fyStartYear = today.getMonthValue() >= 4 ? today.getYear() : today.getYear() - 1;
        YearMonth earliest = YearMonth.of(fyStartYear, 4);
        YearMonth latest = YearMonth.from(today);

        for (Challan c : challanRepo.findByCompanyIdOrderByCreatedAtDesc(companyId)) {
            if (c.getChallanDate() != null) {
                YearMonth ym = YearMonth.from(c.getChallanDate());
                if (ym.isBefore(earliest)) earliest = ym;
                if (ym.isAfter(latest)) latest = ym;
                all.add(ym.format(YM_FMT));
            }
        }
        for (VendorChallan vc : vendorChallanRepo.findByCompanyIdOrderByCreatedAtDesc(companyId)) {
            if (vc.getChallanDate() != null) {
                YearMonth ym = YearMonth.from(vc.getChallanDate());
                if (ym.isBefore(earliest)) earliest = ym;
                if (ym.isAfter(latest)) latest = ym;
                all.add(ym.format(YM_FMT));
            }
        }
        for (ProductionRecord pr : productionRepo.findByCompanyIdOrderByProductionDateDescCreatedAtDesc(companyId)) {
            if (pr.getProductionDate() != null) {
                YearMonth ym = YearMonth.from(pr.getProductionDate());
                if (ym.isBefore(earliest)) earliest = ym;
                if (ym.isAfter(latest)) latest = ym;
                all.add(ym.format(YM_FMT));
            }
        }
        for (String m : new ArrayList<>(all)) {
            if (m != null && m.matches("\\d{4}-\\d{2}")) {
                YearMonth ym = YearMonth.parse(m, YM_FMT);
                if (ym.isBefore(earliest)) earliest = ym;
                if (ym.isAfter(latest)) latest = ym;
            }
        }

        // Fill every month continuously from earliest to latest so no month is missing
        YearMonth cursor = earliest;
        int guard = 0;
        while (!cursor.isAfter(latest) && guard < 120) {
            all.add(cursor.format(YM_FMT));
            cursor = cursor.plusMonths(1);
            guard++;
        }

        if (includeMonth != null && includeMonth.matches("\\d{4}-\\d{2}")) {
            all.add(includeMonth);
        }
        return new ArrayList<>(all);
    }

    /**
     * Backfills ALL existing challans, vendor challans, and production records into their respective
     * monthly Master Sheets (one row per challan, preserving any manual edits already entered).
     */
    @Transactional
    public Map<String, Object> syncAllExisting(ShutteringCompany company) {
        Long cid = company.getId();
        int createdCount = 0;
        int updatedCount = 0;
        Set<String> touchedMonths = new TreeSet<>();

        // 1. Group party challans by (month, section, challanNumber)
        Map<String, List<Challan>> partyGroups = new LinkedHashMap<>();
        for (Challan c : challanRepo.findByCompanyIdOrderByCreatedAtDesc(cid)) {
            String section = mapPartyChallanSection(c.getType());
            if (section == null || safeTrim(c.getChallanNumber()).isEmpty()) continue;
            String key = toMonth(c.getChallanDate()) + "::" + section + "::" + safeUpper(c.getChallanNumber());
            partyGroups.computeIfAbsent(key, k -> new ArrayList<>()).add(c);
        }
        for (List<Challan> lines : partyGroups.values()) {
            Challan first = lines.get(0);
            BigDecimal totalCartage = lines.stream()
                    .map(x -> x.getTransportCharge() != null ? x.getTransportCharge() : BigDecimal.ZERO)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            Double kataWt = lines.stream()
                    .map(Challan::getEstimateWeight)
                    .filter(w -> w != null && w > 0)
                    .findFirst().orElse(0.0);
            String party = first.getSite() != null ? first.getSite().getPartyName() : "";
            String veh = lines.stream().map(Challan::getVehicleNo).filter(v -> v != null && !v.isBlank()).findFirst().orElse("");
            String drv = lines.stream().map(Challan::getTransporterName).filter(v -> v != null && !v.isBlank()).findFirst().orElse("");
            String mob = lines.stream().map(Challan::getDriverMobile).filter(v -> v != null && !v.isBlank()).findFirst().orElse("");
            String notes = lines.stream().map(Challan::getNotes).filter(v -> v != null && !v.isBlank()).findFirst().orElse("");

            boolean created = syncChallanEntry(
                    company, first.getType(), first.getChallanNumber(), first.getChallanDate(),
                    party, kataWt, totalCartage, veh, drv, mob, notes, null, null);
            touchedMonths.add(toMonth(first.getChallanDate()));
            if (created) createdCount++;
            else updatedCount++;
        }

        // 2. Group vendor challans by (month, section, challanNumber)
        Map<String, List<VendorChallan>> vendorGroups = new LinkedHashMap<>();
        for (VendorChallan vc : vendorChallanRepo.findByCompanyIdOrderByCreatedAtDesc(cid)) {
            String section = mapVendorChallanSection(vc.getChallanType());
            if (section == null || safeTrim(vc.getChallanNumber()).isEmpty()) continue;
            String key = toMonth(vc.getChallanDate()) + "::" + section + "::" + safeUpper(vc.getChallanNumber());
            vendorGroups.computeIfAbsent(key, k -> new ArrayList<>()).add(vc);
        }
        for (List<VendorChallan> lines : vendorGroups.values()) {
            VendorChallan first = lines.get(0);
            BigDecimal totalCartage = lines.stream()
                    .map(x -> x.getTransportCharge() != null ? x.getTransportCharge() : BigDecimal.ZERO)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            Double kataWt = lines.stream()
                    .map(VendorChallan::getEstimateWeight)
                    .filter(w -> w != null && w > 0)
                    .findFirst().orElse(0.0);
            String veh = lines.stream().map(VendorChallan::getVehicleNo).filter(v -> v != null && !v.isBlank()).findFirst().orElse("");
            String drv = lines.stream().map(VendorChallan::getTransporterName).filter(v -> v != null && !v.isBlank()).findFirst().orElse("");
            String mob = lines.stream().map(VendorChallan::getDriverMobile).filter(v -> v != null && !v.isBlank()).findFirst().orElse("");
            String notes = lines.stream().map(VendorChallan::getNotes).filter(v -> v != null && !v.isBlank()).findFirst().orElse("");

            boolean created = syncVendorChallanEntry(
                    company, first.getChallanType(), first.getChallanNumber(), first.getChallanDate(),
                    first.getVendorName(), kataWt, totalCartage, veh, drv, mob, notes, null, null);
            touchedMonths.add(toMonth(first.getChallanDate()));
            if (created) createdCount++;
            else updatedCount++;
        }

        // 3. Sync production records
        for (ProductionRecord pr : productionRepo.findByCompanyIdOrderByProductionDateDescCreatedAtDesc(cid)) {
            String itemName = pr.getInventoryItem() != null ? pr.getInventoryItem().getItemName() : "";
            boolean created = syncProductionEntry(
                    company, pr.getId(), pr.getProductionDate(), itemName,
                    pr.getQuantity(), pr.getUnitWeightKg(), pr.getBatchNo(), pr.getNotes());
            touchedMonths.add(toMonth(pr.getProductionDate()));
            if (created) createdCount++;
            else updatedCount++;
        }

        List<String> allMonths = listAllMonthsFromStart(cid, null);
        return Map.of(
                "created", createdCount,
                "updated", updatedCount,
                "monthCount", allMonths.size(),
                "months", allMonths,
                "touchedMonths", new ArrayList<>(touchedMonths),
                "message", "Synced Master Sheet: " + createdCount + " new row(s) added, " + updatedCount + " existing updated across " + touchedMonths.size() + " month(s)."
        );
    }
}
