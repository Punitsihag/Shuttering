package com.shuttering.app.controller;

import com.shuttering.app.entity.AppUser;
import com.shuttering.app.entity.SecurityGateEntry;
import com.shuttering.app.entity.ShutteringCompany;
import com.shuttering.app.exception.ApiException;
import com.shuttering.app.repository.SecurityGateEntryRepository;
import com.shuttering.app.repository.ShutteringCompanyRepository;
import com.shuttering.app.service.TaskPermissionService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * Fully isolated REST API for Godown Security Gate Register
 * (mirrors Skywinn_Security_Gate_Register.xlsx).
 * STRICTLY does NOT modify stock, challans, master sheet, or balance sheets.
 */
@RestController
@RequestMapping("/api/company/security-gate-entries")
@RequiredArgsConstructor
public class SecurityGateController {

    private final SecurityGateEntryRepository entryRepo;
    private final ShutteringCompanyRepository companyRepo;
    private final TaskPermissionService taskPermissionService;

    public record SecurityGateEntryReq(
            LocalDate entryDate,
            String partyName,
            String movementType,
            String vehicleNo,
            String driverName,
            String mobileNo,
            String timeIn,
            String vehicleImageInDataUrl,
            String vehicleImageInName,
            String timeOut,
            String vehicleImageOutDataUrl,
            String vehicleImageOutName
    ) {}

    public record SecurityGateEntryDto(
            Long id,
            LocalDate entryDate,
            String partyName,
            String movementType,
            String vehicleNo,
            String driverName,
            String mobileNo,
            String timeIn,
            String vehicleImageInDataUrl,
            String vehicleImageInName,
            String timeOut,
            String vehicleImageOutDataUrl,
            String vehicleImageOutName,
            String status,
            String createdByEmail,
            String createdByName,
            Long createdByUserId,
            Instant createdAt,
            Instant updatedAt
    ) {}

    private ShutteringCompany requireCompany(AppUser user) {
        if (user == null || user.getCompany() == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Company workspace required.");
        }
        return companyRepo.findById(user.getCompany().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Company not found."));
    }

    private String clean(String v) {
        return v == null ? "" : v.trim();
    }

    private String cleanUpper(String v) {
        return clean(v).toUpperCase();
    }

    private String normalizeMovement(String v) {
        String u = cleanUpper(v);
        return "UNLOADING".equals(u) ? "UNLOADING" : "LOADING";
    }

    private String safeImageDataUrl(String url) {
        String s = clean(url);
        if (s.isEmpty()) return "";
        if (!s.startsWith("data:image/")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Only valid image uploads are allowed.");
        }
        if (s.length() > 3_500_000) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Image is too large after compression. Please choose a smaller photo.");
        }
        return s;
    }

    private SecurityGateEntryDto toDto(SecurityGateEntry e) {
        return new SecurityGateEntryDto(
                e.getId(),
                e.getEntryDate(),
                e.getPartyName(),
                e.getMovementType(),
                e.getVehicleNo(),
                e.getDriverName(),
                e.getMobileNo(),
                e.getTimeIn(),
                e.getVehicleImageInDataUrl(),
                e.getVehicleImageInName(),
                e.getTimeOut(),
                e.getVehicleImageOutDataUrl(),
                e.getVehicleImageOutName(),
                e.computeStatus(),
                e.getCreatedByEmail(),
                e.getCreatedByName(),
                e.getCreatedByUserId(),
                e.getCreatedAt(),
                e.getUpdatedAt()
        );
    }

    private void applyRequest(SecurityGateEntry e, SecurityGateEntryReq req) {
        String party = cleanUpper(req.partyName());
        String vehicle = cleanUpper(req.vehicleNo());
        if (party.isEmpty() && vehicle.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please enter Party Name or Vehicle No.");
        }
        e.setEntryDate(req.entryDate() != null ? req.entryDate() : LocalDate.now());
        e.setPartyName(party);
        e.setMovementType(normalizeMovement(req.movementType()));
        e.setVehicleNo(vehicle);
        e.setDriverName(clean(req.driverName()));
        e.setMobileNo(clean(req.mobileNo()));
        e.setTimeIn(clean(req.timeIn()));
        e.setVehicleImageInDataUrl(safeImageDataUrl(req.vehicleImageInDataUrl()));
        e.setVehicleImageInName(clean(req.vehicleImageInName()));
        e.setTimeOut(clean(req.timeOut()));
        e.setVehicleImageOutDataUrl(safeImageDataUrl(req.vehicleImageOutDataUrl()));
        e.setVehicleImageOutName(clean(req.vehicleImageOutName()));
        e.setStatus(e.computeStatus());
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<SecurityGateEntryDto> list(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.SECURITY_GATE_VIEW);
        ShutteringCompany company = requireCompany(user);
        return entryRepo.findByCompanyIdOrderByEntryDateDescIdDesc(company.getId())
                .stream()
                .map(this::toDto)
                .toList();
    }

    @PostMapping
    @Transactional
    public ResponseEntity<SecurityGateEntryDto> create(
            @AuthenticationPrincipal AppUser user,
            @RequestBody SecurityGateEntryReq req
    ) {
        taskPermissionService.requireTask(user, TaskPermissionService.SECURITY_GATE_ADD);
        ShutteringCompany company = requireCompany(user);
        SecurityGateEntry e = new SecurityGateEntry();
        e.setCompany(company);
        e.setCreatedByEmail(user.getEmail());
        e.setCreatedByName(user.getFullName() != null && !user.getFullName().isBlank() ? user.getFullName() : user.getEmail());
        e.setCreatedByUserId(user.getId());
        applyRequest(e, req);
        return ResponseEntity.status(HttpStatus.CREATED).body(toDto(entryRepo.save(e)));
    }

    @PutMapping("/{id}")
    @Transactional
    public SecurityGateEntryDto update(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id,
            @RequestBody SecurityGateEntryReq req
    ) {
        taskPermissionService.requireTask(user, TaskPermissionService.SECURITY_GATE_EDIT);
        ShutteringCompany company = requireCompany(user);
        SecurityGateEntry e = entryRepo.findByIdAndCompanyId(id, company.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Security Gate entry not found."));
        applyRequest(e, req);
        return toDto(entryRepo.save(e));
    }

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> delete(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id
    ) {
        taskPermissionService.requireTask(user, TaskPermissionService.SECURITY_GATE_DELETE);
        ShutteringCompany company = requireCompany(user);
        SecurityGateEntry e = entryRepo.findByIdAndCompanyId(id, company.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Security Gate entry not found."));
        entryRepo.delete(e);
        return ResponseEntity.ok(Map.of("deleted", true, "id", id));
    }
}
