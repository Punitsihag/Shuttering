package com.shuttering.app.service;

import com.shuttering.app.entity.Challan;
import com.shuttering.app.entity.MasterSheetEntry;
import com.shuttering.app.entity.ShutteringCompany;
import com.shuttering.app.entity.VehicleDriver;
import com.shuttering.app.entity.VendorChallan;
import com.shuttering.app.repository.ChallanRepository;
import com.shuttering.app.repository.MasterSheetEntryRepository;
import com.shuttering.app.repository.VehicleDriverRepository;
import com.shuttering.app.repository.VendorChallanRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
@RequiredArgsConstructor
public class VehicleDriverService {

    private final VehicleDriverRepository vehicleDriverRepo;
    private final ChallanRepository challanRepo;
    private final VendorChallanRepository vendorChallanRepo;
    private final MasterSheetEntryRepository masterSheetRepo;

    public record VehicleDriverDto(
            Long id,
            String vehicleKey,
            String vehicleNo,
            String driverName,
            String driverMobile,
            Instant updatedAt
    ) {}

    public static String normalizeKey(String raw) {
        if (raw == null) return "";
        return raw.trim().toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]", "");
    }

    public static String formatDisplay(String raw) {
        if (raw == null) return "";
        return raw.trim().toUpperCase(Locale.ROOT).replaceAll("\\s+", " ");
    }

    @Transactional
    public VehicleDriver upsert(ShutteringCompany company, String vehicleNo, String driverName, String driverMobile) {
        if (company == null) return null;
        String key = normalizeKey(vehicleNo);
        if (key.isEmpty()) return null;

        String display = formatDisplay(vehicleNo);
        if (display.length() > 60) display = display.substring(0, 60);
        if (key.length() > 40) key = key.substring(0, 40);
        String name = driverName != null ? driverName.trim() : "";
        String mobile = driverMobile != null ? driverMobile.trim() : "";
        if (name.length() > 150) name = name.substring(0, 150);
        if (mobile.length() > 40) mobile = mobile.substring(0, 40);

        Optional<VehicleDriver> existingOpt = vehicleDriverRepo.findByCompanyIdAndVehicleKey(company.getId(), key);
        if (existingOpt.isPresent()) {
            VehicleDriver existing = existingOpt.get();
            existing.setVehicleNo(display);
            if (!name.isEmpty()) existing.setDriverName(name);
            if (!mobile.isEmpty()) existing.setDriverMobile(mobile);
            existing.setUpdatedAt(Instant.now());
            return vehicleDriverRepo.save(existing);
        }

        VehicleDriver created = VehicleDriver.builder()
                .company(company)
                .vehicleKey(key)
                .vehicleNo(display)
                .driverName(name)
                .driverMobile(mobile)
                .updatedAt(Instant.now())
                .build();
        return vehicleDriverRepo.save(created);
    }

    @Transactional(readOnly = true)
    public List<VehicleDriverDto> listForCompany(Long companyId) {
        Map<String, VehicleDriverDto> merged = new LinkedHashMap<>();

        // 1. Explicitly saved vehicle_drivers (newest first)
        for (VehicleDriver vd : vehicleDriverRepo.findByCompanyIdOrderByUpdatedAtDesc(companyId)) {
            mergeEntry(merged, vd.getId(), vd.getVehicleNo(), vd.getDriverName(), vd.getDriverMobile(), vd.getUpdatedAt());
        }

        // 2. Historical party challans (newest first)
        for (Challan c : challanRepo.findByCompanyIdOrderByCreatedAtDesc(companyId)) {
            mergeEntry(merged, null, c.getVehicleNo(), c.getTransporterName(), c.getDriverMobile(), c.getCreatedAt());
        }

        // 3. Historical vendor challans (newest first)
        for (VendorChallan vc : vendorChallanRepo.findByCompanyIdOrderByCreatedAtDesc(companyId)) {
            mergeEntry(merged, null, vc.getVehicleNo(), vc.getTransporterName(), vc.getDriverMobile(), vc.getCreatedAt());
        }

        // 4. Historical master sheet entries (newest first)
        for (MasterSheetEntry m : masterSheetRepo.findByCompanyIdOrderByIdDesc(companyId)) {
            mergeEntry(merged, null, m.getVehicleNumber(), m.getDriverName(), m.getDriverNumber(), m.getCreatedAt());
        }

        List<VehicleDriverDto> out = new ArrayList<>(merged.values());
        out.sort((a, b) -> {
            Instant ta = a.updatedAt() != null ? a.updatedAt() : Instant.EPOCH;
            Instant tb = b.updatedAt() != null ? b.updatedAt() : Instant.EPOCH;
            int cmp = tb.compareTo(ta);
            if (cmp != 0) return cmp;
            return a.vehicleNo().compareToIgnoreCase(b.vehicleNo());
        });
        return out;
    }

    private void mergeEntry(
            Map<String, VehicleDriverDto> map,
            Long id,
            String rawVehicleNo,
            String rawDriverName,
            String rawDriverMobile,
            Instant updatedAt
    ) {
        String key = normalizeKey(rawVehicleNo);
        if (key.isEmpty()) return;
        String display = formatDisplay(rawVehicleNo);
        String name = rawDriverName != null ? rawDriverName.trim() : "";
        String mobile = rawDriverMobile != null ? rawDriverMobile.trim() : "";
        Instant ts = updatedAt != null ? updatedAt : Instant.EPOCH;

        VehicleDriverDto existing = map.get(key);
        if (existing == null) {
            map.put(key, new VehicleDriverDto(id, key, display, name, mobile, ts));
            return;
        }
        String mergedName = !existing.driverName().isEmpty() ? existing.driverName() : name;
        String mergedMobile = !existing.driverMobile().isEmpty() ? existing.driverMobile() : mobile;
        Long mergedId = existing.id() != null ? existing.id() : id;
        Instant mergedTs = existing.updatedAt() != null && existing.updatedAt().isAfter(ts) ? existing.updatedAt() : ts;
        map.put(key, new VehicleDriverDto(mergedId, key, existing.vehicleNo(), mergedName, mergedMobile, mergedTs));
    }

    @Transactional
    public boolean delete(Long companyId, Long id) {
        Optional<VehicleDriver> found = vehicleDriverRepo.findByIdAndCompanyId(id, companyId);
        if (found.isEmpty()) return false;
        vehicleDriverRepo.delete(found.get());
        return true;
    }
}
