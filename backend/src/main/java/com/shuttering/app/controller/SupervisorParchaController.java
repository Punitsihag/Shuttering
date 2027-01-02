package com.shuttering.app.controller;

import com.shuttering.app.entity.AppUser;
import com.shuttering.app.entity.Role;
import com.shuttering.app.entity.ShutteringCompany;
import com.shuttering.app.entity.StaffUser;
import com.shuttering.app.entity.SupervisorName;
import com.shuttering.app.entity.SupervisorParcha;
import com.shuttering.app.exception.ApiException;
import com.shuttering.app.repository.ShutteringCompanyRepository;
import com.shuttering.app.repository.StaffUserRepository;
import com.shuttering.app.repository.SupervisorNameRepository;
import com.shuttering.app.repository.SupervisorParchaRepository;
import com.shuttering.app.service.TaskPermissionService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.regex.Pattern;

/**
 * Fully isolated REST API for Supervisor Parcha (mirrors Skywinn_Supervisor_Parcha.xlsx).
 * STRICTLY does NOT modify InventoryItem stock, DailyGodownStock, MasterSheet, Challans, or SiteAccount balances.
 * Enforces per-supervisor record ownership (each supervisor can only edit/delete their own records),
 * auto-locks assigned supervisor names for sub-users, and archives deletes to a Deleted Parchas tab.
 */
@RestController
@RequestMapping("/api/company/supervisor-parchas")
@RequiredArgsConstructor
public class SupervisorParchaController {

    private static final List<String> DEFAULT_SUPERVISORS = List.of(
            "OM PARKASH",
            "VIPIN",
            "VIJAY",
            "DEEPAK"
    );

    private static final Pattern DAMAGE_SHORT_PATTERN = Pattern.compile(
            "\\b(damage|damaged|dmg|short|shortage|broken|missing|crack|cracked|bent|loss|lost|defective)\\b",
            Pattern.CASE_INSENSITIVE
    );

    private final SupervisorParchaRepository parchaRepo;
    private final SupervisorNameRepository supervisorRepo;
    private final ShutteringCompanyRepository companyRepo;
    private final StaffUserRepository staffUserRepo;
    private final TaskPermissionService taskPermissionService;
    private final ObjectMapper objectMapper;

    public record ParchaItemDto(
            Integer srNo,
            String description,
            Double qty,
            String unit,
            String condition,
            String remarks,
            String imageDataUrl,
            String imageName
    ) {}

    public record SupervisorParchaReq(
            LocalDate parchaDate,
            String movementType,
            String partyName,
            String challanNo,
            String driverName,
            String vehicleNo,
            String driverMobile,
            String supervisorName,
            String timeInOut,
            String kataParchiImageDataUrl,
            String kataParchiImageName,
            List<ParchaItemDto> items
    ) {}

    public record SupervisorParchaDto(
            Long id,
            LocalDate parchaDate,
            String movementType,
            String partyName,
            String challanNo,
            String driverName,
            String vehicleNo,
            String driverMobile,
            String supervisorName,
            String timeInOut,
            String kataParchiImageDataUrl,
            String kataParchiImageName,
            double totalQuantity,
            boolean hasDamageOrShort,
            List<ParchaItemDto> items,
            String createdByEmail,
            String createdByName,
            Long createdByUserId,
            boolean deleted,
            Instant deletedAt,
            String deletedByEmail,
            String deletedByName,
            Instant createdAt,
            Instant updatedAt
    ) {}

    public record SupervisorNameReq(String name) {}
    public record SupervisorNameDto(Long id, String name, Instant createdAt) {}

    private ShutteringCompany requireCompany(AppUser user) {
        if (user == null || user.getCompany() == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Company workspace required.");
        }
        return companyRepo.findById(user.getCompany().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Company not found."));
    }

    private boolean isOwnerOrAllAccess(AppUser user) {
        if (user == null) return false;
        if (user.getRole() == Role.ADMIN || user.getStaffUserId() == null) return true;
        Map<String, Boolean> perms = taskPermissionService.effectivePermissions(user);
        return Boolean.TRUE.equals(perms.get(TaskPermissionService.SUPERVISOR_PARCHA_ALL_ACCESS));
    }

    private String getAssignedSupervisorName(AppUser user, Long companyId) {
        if (user == null || user.getStaffUserId() == null || companyId == null) return "";
        return staffUserRepo.findByIdAndCompanyId(user.getStaffUserId(), companyId)
                .map(StaffUser::getAssignedSupervisorName)
                .filter(s -> s != null && !s.isBlank())
                .map(s -> s.trim().toUpperCase(Locale.ROOT))
                .orElse("");
    }

    private boolean isOwnedByUser(SupervisorParcha entity, AppUser user, Long companyId) {
        if (entity == null || user == null) return false;
        if (entity.getCreatedByUserId() != null && entity.getCreatedByUserId().equals(user.getId())) {
            return true;
        }
        if (entity.getCreatedByEmail() != null && !entity.getCreatedByEmail().isBlank()
                && user.getEmail() != null && entity.getCreatedByEmail().equalsIgnoreCase(user.getEmail())) {
            return true;
        }
        // Fallback for older records created before createdByEmail tracking: match assigned supervisor name
        if (entity.getCreatedByEmail() == null || entity.getCreatedByEmail().isBlank()) {
            String assigned = getAssignedSupervisorName(user, companyId);
            if (!assigned.isEmpty() && entity.getSupervisorName() != null
                    && assigned.equalsIgnoreCase(entity.getSupervisorName().trim())) {
                return true;
            }
        }
        return false;
    }

    private void requireOwnerOrRecordCreator(SupervisorParcha entity, AppUser user, Long companyId, String actionLabel) {
        if (isOwnerOrAllAccess(user)) return;
        if (!isOwnedByUser(entity, user, companyId)) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "Permission denied: you can only " + actionLabel + " your own Supervisor Parcha records."
            );
        }
    }

    private boolean isItemDamageOrShort(ParchaItemDto it) {
        if (it == null) return false;
        String cond = it.condition() != null ? it.condition().trim().toUpperCase() : "";
        if ("DAMAGE".equals(cond) || "SHORT".equals(cond)) return true;
        String desc = it.description() != null ? it.description() : "";
        String rem = it.remarks() != null ? it.remarks() : "";
        return DAMAGE_SHORT_PATTERN.matcher(desc + " " + rem).find();
    }

    private List<ParchaItemDto> normalizeAndValidateItems(List<ParchaItemDto> rawItems) {
        List<ParchaItemDto> clean = new ArrayList<>();
        if (rawItems == null) return clean;
        int sr = 1;
        for (ParchaItemDto it : rawItems) {
            if (it == null) continue;
            String desc = it.description() != null ? it.description().trim().toUpperCase() : "";
            double qty = it.qty() != null && Double.isFinite(it.qty()) && it.qty() >= 0 ? it.qty() : 0;
            String unit = (it.unit() != null && !it.unit().isBlank()) ? it.unit().trim().toUpperCase() : "PCS";
            String cond = (it.condition() != null && !it.condition().isBlank()) ? it.condition().trim().toUpperCase() : "OK";
            String remarks = it.remarks() != null ? it.remarks().trim() : "";
            String img = it.imageDataUrl() != null ? it.imageDataUrl().trim() : "";
            String imgName = it.imageName() != null ? it.imageName().trim() : "";

            boolean hasContent = !desc.isEmpty() || qty > 0 || !remarks.isEmpty() || !img.isEmpty()
                    || "DAMAGE".equals(cond) || "SHORT".equals(cond) || "EXTRA".equals(cond);
            if (!hasContent) continue;

            ParchaItemDto normalized = new ParchaItemDto(sr++, desc, qty, unit, cond, remarks, img, imgName);
            if (isItemDamageOrShort(normalized) && (img.isEmpty() || !img.startsWith("data:image/"))) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "Image upload is MANDATORY for damaged or short item: " + (desc.isEmpty() ? ("Row " + (sr - 1)) : desc)
                );
            }
            clean.add(normalized);
        }
        return clean;
    }

    private String writeItemsJson(List<ParchaItemDto> items) {
        try {
            return objectMapper.writeValueAsString(items);
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to serialize parcha items.");
        }
    }

    private List<ParchaItemDto> readItemsJson(String json, Long parchaId) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<List<ParchaItemDto>>() {});
        } catch (Exception ex) {
            org.slf4j.LoggerFactory.getLogger(SupervisorParchaController.class)
                    .warn("Failed to parse itemsJson for SupervisorParcha id={} (len={}, preview={}): {}",
                            parchaId, json.length(),
                            json.length() > 40 ? json.substring(0, 40) : json,
                            ex.getMessage());
            return List.of();
        }
    }

    private String requireKataParchiImage(String rawImg) {
        String img = rawImg != null ? rawImg.trim() : "";
        if (img.isEmpty()) {
            return "";
        }
        if (!img.startsWith("data:image/")) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid Kata Parchi image format. Please upload a valid photo."
            );
        }
        return img;
    }

    private SupervisorParchaDto toDto(SupervisorParcha p) {
        List<ParchaItemDto> items = readItemsJson(p.getItemsJson(), p.getId());
        return new SupervisorParchaDto(
                p.getId(),
                p.getParchaDate(),
                p.getMovementType(),
                p.getPartyName(),
                p.getChallanNo(),
                p.getDriverName(),
                p.getVehicleNo(),
                p.getDriverMobile(),
                p.getSupervisorName(),
                p.getTimeInOut(),
                p.getKataParchiImageDataUrl(),
                p.getKataParchiImageName(),
                p.getTotalQuantity(),
                p.isHasDamageOrShort(),
                items,
                p.getCreatedByEmail() != null ? p.getCreatedByEmail() : "",
                p.getCreatedByName() != null ? p.getCreatedByName() : "",
                p.getCreatedByUserId(),
                p.isDeleted(),
                p.getDeletedAt(),
                p.getDeletedByEmail() != null ? p.getDeletedByEmail() : "",
                p.getDeletedByName() != null ? p.getDeletedByName() : "",
                p.getCreatedAt(),
                p.getUpdatedAt()
        );
    }

    private List<SupervisorName> ensureDefaultSupervisors(ShutteringCompany company) {
        Long cid = company.getId();
        if (supervisorRepo.countByCompanyId(cid) == 0) {
            for (String def : DEFAULT_SUPERVISORS) {
                supervisorRepo.save(SupervisorName.builder().company(company).name(def).build());
            }
        }
        return supervisorRepo.findByCompanyIdOrderByNameAsc(cid);
    }

    @GetMapping("/supervisors")
    @Transactional
    public ResponseEntity<List<SupervisorNameDto>> listSupervisors(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.SUPERVISOR_PARCHA_VIEW);
        ShutteringCompany company = requireCompany(user);
        List<SupervisorName> list = ensureDefaultSupervisors(company);
        return ResponseEntity.ok(list.stream().map(s -> new SupervisorNameDto(s.getId(), s.getName(), s.getCreatedAt())).toList());
    }

    @PostMapping("/supervisors")
    @Transactional
    public ResponseEntity<SupervisorNameDto> addSupervisor(
            @AuthenticationPrincipal AppUser user,
            @RequestBody SupervisorNameReq req) {
        taskPermissionService.requireTask(user, TaskPermissionService.SUPERVISOR_PARCHA_SUPERVISORS);
        ShutteringCompany company = requireCompany(user);
        ensureDefaultSupervisors(company);
        String name = req != null && req.name() != null ? req.name().trim().toUpperCase() : "";
        if (name.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Supervisor name is required.");
        }
        if (supervisorRepo.findByCompanyIdAndNameIgnoreCase(company.getId(), name).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "Supervisor '" + name + "' already exists.");
        }
        SupervisorName saved = supervisorRepo.save(SupervisorName.builder().company(company).name(name).build());
        return ResponseEntity.status(HttpStatus.CREATED).body(new SupervisorNameDto(saved.getId(), saved.getName(), saved.getCreatedAt()));
    }

    @DeleteMapping("/supervisors/{id}")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteSupervisor(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id) {
        taskPermissionService.requireTask(user, TaskPermissionService.SUPERVISOR_PARCHA_SUPERVISORS);
        Long cid = requireCompany(user).getId();
        SupervisorName s = supervisorRepo.findByIdAndCompanyId(id, cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Supervisor not found."));
        supervisorRepo.delete(s);
        return ResponseEntity.ok(Map.of("message", "Supervisor removed."));
    }

    @GetMapping
    @Transactional(readOnly = true)
    public ResponseEntity<List<SupervisorParchaDto>> list(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.SUPERVISOR_PARCHA_VIEW);
        Long cid = requireCompany(user).getId();
        return ResponseEntity.ok(
                parchaRepo.findByCompanyIdAndDeletedFalseOrderByParchaDateDescIdDesc(cid)
                        .stream()
                        .map(this::toDto)
                        .toList()
        );
    }

    @GetMapping("/deleted")
    @Transactional(readOnly = true)
    public ResponseEntity<List<SupervisorParchaDto>> listDeleted(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.SUPERVISOR_PARCHA_VIEW);
        Long cid = requireCompany(user).getId();
        boolean allAccess = isOwnerOrAllAccess(user);
        return ResponseEntity.ok(
                parchaRepo.findByCompanyIdAndDeletedTrueOrderByDeletedAtDescIdDesc(cid)
                        .stream()
                        .filter(p -> allAccess || isOwnedByUser(p, user, cid))
                        .map(this::toDto)
                        .toList()
        );
    }

    @PostMapping
    @Transactional
    public ResponseEntity<SupervisorParchaDto> create(
            @AuthenticationPrincipal AppUser user,
            @RequestBody SupervisorParchaReq req) {
        taskPermissionService.requireTask(user, TaskPermissionService.SUPERVISOR_PARCHA_ADD);
        ShutteringCompany company = requireCompany(user);
        if (req == null) throw new ApiException(HttpStatus.BAD_REQUEST, "Request body required.");
        List<ParchaItemDto> items = normalizeAndValidateItems(req.items());
        if (items.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please add at least one item row.");
        }
        double totalQty = items.stream().mapToDouble(i -> i.qty() != null ? i.qty() : 0).sum();
        boolean hasDmg = items.stream().anyMatch(this::isItemDamageOrShort);

        String kataImg = requireKataParchiImage(req.kataParchiImageDataUrl());
        String kataName = req.kataParchiImageName() != null ? req.kataParchiImageName().trim() : "";

        // Auto-lock supervisor name when sub-user has an assigned supervisor name and no ALL_ACCESS override
        String assignedSup = !isOwnerOrAllAccess(user) ? getAssignedSupervisorName(user, company.getId()) : "";
        String finalSupervisorName = !assignedSup.isEmpty() ? assignedSup : req.supervisorName();

        SupervisorParcha entity = SupervisorParcha.builder()
                .company(company)
                .parchaDate(req.parchaDate() != null ? req.parchaDate() : LocalDate.now())
                .movementType(req.movementType() != null && !req.movementType().isBlank() ? req.movementType().trim().toUpperCase() : "LOADING")
                .partyName(req.partyName())
                .challanNo(req.challanNo())
                .driverName(req.driverName())
                .vehicleNo(req.vehicleNo())
                .driverMobile(req.driverMobile())
                .supervisorName(finalSupervisorName)
                .timeInOut(req.timeInOut())
                .kataParchiImageDataUrl(kataImg)
                .kataParchiImageName(kataName)
                .totalQuantity(totalQty)
                .hasDamageOrShort(hasDmg)
                .itemsJson(writeItemsJson(items))
                .createdByUserId(user.getId())
                .createdByEmail(user.getEmail() != null ? user.getEmail().trim().toLowerCase() : "")
                .createdByName(user.getFullName() != null ? user.getFullName().trim() : "")
                .deleted(false)
                .build();
        return ResponseEntity.status(HttpStatus.CREATED).body(toDto(parchaRepo.save(entity)));
    }

    @PutMapping("/{id}")
    @Transactional
    public ResponseEntity<SupervisorParchaDto> update(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id,
            @RequestBody SupervisorParchaReq req) {
        taskPermissionService.requireTask(user, TaskPermissionService.SUPERVISOR_PARCHA_EDIT);
        Long cid = requireCompany(user).getId();
        SupervisorParcha entity = parchaRepo.findByIdAndCompanyId(id, cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Supervisor Parcha not found."));
        requireOwnerOrRecordCreator(entity, user, cid, "edit");

        List<ParchaItemDto> items = normalizeAndValidateItems(req.items());
        if (items.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please add at least one item row.");
        }
        String kataImg = requireKataParchiImage(req.kataParchiImageDataUrl());
        String kataName = req.kataParchiImageName() != null ? req.kataParchiImageName().trim() : "";
        double totalQty = items.stream().mapToDouble(i -> i.qty() != null ? i.qty() : 0).sum();
        boolean hasDmg = items.stream().anyMatch(this::isItemDamageOrShort);

        String assignedSup = !isOwnerOrAllAccess(user) ? getAssignedSupervisorName(user, cid) : "";
        String finalSupervisorName = !assignedSup.isEmpty() ? assignedSup : req.supervisorName();

        if (req.parchaDate() != null) entity.setParchaDate(req.parchaDate());
        if (req.movementType() != null && !req.movementType().isBlank()) entity.setMovementType(req.movementType().trim().toUpperCase());
        entity.setPartyName(req.partyName());
        entity.setChallanNo(req.challanNo());
        entity.setDriverName(req.driverName());
        entity.setVehicleNo(req.vehicleNo());
        entity.setDriverMobile(req.driverMobile());
        entity.setSupervisorName(finalSupervisorName);
        entity.setTimeInOut(req.timeInOut());
        entity.setKataParchiImageDataUrl(kataImg);
        entity.setKataParchiImageName(kataName);
        entity.setTotalQuantity(totalQty);
        entity.setHasDamageOrShort(hasDmg);
        entity.setItemsJson(writeItemsJson(items));
        return ResponseEntity.ok(toDto(parchaRepo.save(entity)));
    }

    /** Soft delete — moves record to the Deleted Parchas archive tab. */
    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<Map<String, String>> delete(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id) {
        taskPermissionService.requireTask(user, TaskPermissionService.SUPERVISOR_PARCHA_DELETE);
        Long cid = requireCompany(user).getId();
        SupervisorParcha entity = parchaRepo.findByIdAndCompanyId(id, cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Supervisor Parcha not found."));
        requireOwnerOrRecordCreator(entity, user, cid, "delete");

        entity.setDeleted(true);
        entity.setDeletedAt(Instant.now());
        entity.setDeletedByEmail(user.getEmail() != null ? user.getEmail().trim().toLowerCase() : "");
        entity.setDeletedByName(user.getFullName() != null ? user.getFullName().trim() : "");
        parchaRepo.save(entity);
        return ResponseEntity.ok(Map.of("message", "Supervisor Parcha moved to Deleted Parcha tab."));
    }

    @PostMapping("/{id}/restore")
    @Transactional
    public ResponseEntity<SupervisorParchaDto> restore(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id) {
        taskPermissionService.requireTask(user, TaskPermissionService.SUPERVISOR_PARCHA_EDIT);
        Long cid = requireCompany(user).getId();
        SupervisorParcha entity = parchaRepo.findByIdAndCompanyId(id, cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Supervisor Parcha not found."));
        requireOwnerOrRecordCreator(entity, user, cid, "restore");

        entity.setDeleted(false);
        entity.setDeletedAt(null);
        entity.setDeletedByEmail(null);
        entity.setDeletedByName(null);
        return ResponseEntity.ok(toDto(parchaRepo.save(entity)));
    }

    @DeleteMapping("/{id}/permanent")
    @Transactional
    public ResponseEntity<Map<String, String>> deletePermanent(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id) {
        if (!isOwnerOrAllAccess(user)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the Owner can permanently delete archived parchas.");
        }
        Long cid = requireCompany(user).getId();
        SupervisorParcha entity = parchaRepo.findByIdAndCompanyId(id, cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Supervisor Parcha not found."));
        parchaRepo.delete(entity);
        return ResponseEntity.ok(Map.of("message", "Supervisor Parcha permanently deleted."));
    }

    @DeleteMapping("/clear")
    @Transactional
    public ResponseEntity<Map<String, String>> clear(@AuthenticationPrincipal AppUser user) {
        if (!isOwnerOrAllAccess(user)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the Owner can clear all Supervisor Parcha records.");
        }
        Long cid = requireCompany(user).getId();
        Instant now = Instant.now();
        List<SupervisorParcha> active = parchaRepo.findByCompanyIdAndDeletedFalseOrderByParchaDateDescIdDesc(cid);
        for (SupervisorParcha p : active) {
            p.setDeleted(true);
            p.setDeletedAt(now);
            p.setDeletedByEmail(user.getEmail() != null ? user.getEmail().trim().toLowerCase() : "");
            p.setDeletedByName(user.getFullName() != null ? user.getFullName().trim() : "");
        }
        parchaRepo.saveAll(active);
        return ResponseEntity.ok(Map.of("message", "All active Supervisor Parcha records moved to Deleted Parcha tab."));
    }
}
