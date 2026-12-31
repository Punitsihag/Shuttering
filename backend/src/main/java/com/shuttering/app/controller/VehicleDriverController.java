package com.shuttering.app.controller;

import com.shuttering.app.entity.AppUser;
import com.shuttering.app.entity.ShutteringCompany;
import com.shuttering.app.entity.VehicleDriver;
import com.shuttering.app.exception.ApiException;
import com.shuttering.app.repository.ShutteringCompanyRepository;
import com.shuttering.app.service.TaskPermissionService;
import com.shuttering.app.service.VehicleDriverService;
import com.shuttering.app.service.VehicleDriverService.VehicleDriverDto;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/company/drivers")
@RequiredArgsConstructor
public class VehicleDriverController {

    private final VehicleDriverService vehicleDriverService;
    private final ShutteringCompanyRepository companyRepo;
    private final TaskPermissionService taskPermissionService;

    public record SaveDriverReq(String vehicleNo, String driverName, String driverMobile) {}

    private ShutteringCompany requireCompany(AppUser user) {
        if (user == null || user.getCompany() == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Company workspace required.");
        }
        return companyRepo.findById(user.getCompany().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Company not found."));
    }

    @GetMapping
    public ResponseEntity<List<VehicleDriverDto>> list(@AuthenticationPrincipal AppUser user) {
        ShutteringCompany company = requireCompany(user);
        return ResponseEntity.ok(vehicleDriverService.listForCompany(company.getId()));
    }

    @PostMapping
    public ResponseEntity<VehicleDriverDto> save(
            @AuthenticationPrincipal AppUser user,
            @RequestBody SaveDriverReq req) {
        ShutteringCompany company = requireCompany(user);
        if (req == null || VehicleDriverService.normalizeKey(req.vehicleNo()).isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vehicle number is required.");
        }
        VehicleDriver saved = vehicleDriverService.upsert(company, req.vehicleNo(), req.driverName(), req.driverMobile());
        return ResponseEntity.status(HttpStatus.CREATED).body(new VehicleDriverDto(
                saved.getId(),
                saved.getVehicleKey(),
                saved.getVehicleNo(),
                saved.getDriverName(),
                saved.getDriverMobile(),
                saved.getUpdatedAt()
        ));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, String>> delete(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id) {
        taskPermissionService.requireTask(user, TaskPermissionService.CHALLANS_ISSUE);
        ShutteringCompany company = requireCompany(user);
        if (!vehicleDriverService.delete(company.getId(), id)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Saved driver not found.");
        }
        return ResponseEntity.ok(Map.of("message", "Saved driver removed."));
    }
}
