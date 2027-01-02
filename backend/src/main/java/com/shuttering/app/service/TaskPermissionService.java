package com.shuttering.app.service;

import com.shuttering.app.dto.Dtos.TaskDefinitionDto;
import com.shuttering.app.entity.*;
import com.shuttering.app.exception.ApiException;
import com.shuttering.app.repository.ShutteringCompanyRepository;
import com.shuttering.app.repository.StaffUserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import java.util.*;

/**
 * Defines all ERP tasks and enforces Admin-controlled per-task Allow/Deny permissions
 * (and optional Staff User permission restrictions).
 */
@Service
@RequiredArgsConstructor
public class TaskPermissionService {

    public static final String SITES_VIEW = "SITES_VIEW";
    public static final String SITES_MANAGE = "SITES_MANAGE";
    public static final String PARTIES_VIEW = "PARTIES_VIEW";
    public static final String PARTIES_MANAGE = "PARTIES_MANAGE";
    public static final String QUOTATIONS_VIEW = "QUOTATIONS_VIEW";
    public static final String QUOTATIONS_MANAGE = "QUOTATIONS_MANAGE";
    public static final String CHALLANS_VIEW = "CHALLANS_VIEW";
    public static final String CHALLANS_ISSUE = "CHALLANS_ISSUE";
    public static final String CHALLANS_RECEIVE = "CHALLANS_RECEIVE";
    public static final String CHALLANS_LOST = "CHALLANS_LOST";
    public static final String KACHA_CHALLAN_VIEW = "KACHA_CHALLAN_VIEW";
    public static final String KACHA_CHALLAN_MANAGE = "KACHA_CHALLAN_MANAGE";
    public static final String SUPERVISOR_PARCHA_VIEW = "SUPERVISOR_PARCHA_VIEW";
    public static final String SUPERVISOR_PARCHA_MANAGE = "SUPERVISOR_PARCHA_MANAGE";
    public static final String SUPERVISOR_PARCHA_SUPERVISORS = "SUPERVISOR_PARCHA_SUPERVISORS";
    public static final String SUPERVISOR_PARCHA_DOWNLOAD_IMAGE = "SUPERVISOR_PARCHA_DOWNLOAD_IMAGE";
    public static final String SITE_TRANSFER = "SITE_TRANSFER";
    public static final String INVENTORY_VIEW = "INVENTORY_VIEW";
    public static final String INVENTORY_MANAGE = "INVENTORY_MANAGE";
    public static final String DAILY_STOCK_EDIT = "DAILY_STOCK_EDIT";
    public static final String GODOWN_QTY_DELETE = "GODOWN_QTY_DELETE";
    public static final String GODOWN_ITEM_DELETE = "GODOWN_ITEM_DELETE";
    public static final String PRODUCTION_MANAGE = "PRODUCTION_MANAGE";
    public static final String VENDORS_MANAGE = "VENDORS_MANAGE";
    public static final String VENDOR_CHALLANS_VIEW = "VENDOR_CHALLANS_VIEW";
    public static final String VENDOR_CHALLANS_MANAGE = "VENDOR_CHALLANS_MANAGE";
    public static final String MASTER_DATA_VIEW = "MASTER_DATA_VIEW";
    public static final String MASTER_DATA_MANAGE = "MASTER_DATA_MANAGE";
    public static final String PARTY_BALANCE_VIEW = "PARTY_BALANCE_VIEW";
    public static final String OWNER_FORCE_DELETE = "OWNER_FORCE_DELETE";
    public static final String INVOICES_VIEW = "INVOICES_VIEW";
    public static final String INVOICES_CREATE = "INVOICES_CREATE";
    public static final String PAYMENTS_VIEW = "PAYMENTS_VIEW";
    public static final String PAYMENTS_RECEIVE = "PAYMENTS_RECEIVE";
    public static final String OTHER_CHARGES = "OTHER_CHARGES";
    public static final String SALE_INVOICES = "SALE_INVOICES";
    public static final String REPORTS_VIEW = "REPORTS_VIEW";
    public static final String GST_REPORTS = "GST_REPORTS";
    public static final String SETTINGS_MANAGE = "SETTINGS_MANAGE";
    public static final String IMPORT_DATA = "IMPORT_DATA";
    public static final String USERS_MANAGE = "USERS_MANAGE";

    private static final List<TaskDefinitionDto> ALL_TASKS = List.of(
            new TaskDefinitionDto(SITES_VIEW, "View Sites", "Sites & Parties", "View active/closed sites and pending stock summary"),
            new TaskDefinitionDto(SITES_MANAGE, "Add / Edit / Delete Sites", "Sites & Parties", "Create, edit, delete, and close/reopen site accounts"),
            new TaskDefinitionDto(PARTIES_VIEW, "View Parties", "Sites & Parties", "View customer party directory"),
            new TaskDefinitionDto(PARTIES_MANAGE, "Add / Edit / Delete Parties", "Sites & Parties", "Create, update, or delete parties"),
            new TaskDefinitionDto(PARTY_BALANCE_VIEW, "View Party Balance Sheet", "Sites & Parties", "Access live party-wise dispatch, return & balance sheet"),
            new TaskDefinitionDto(QUOTATIONS_VIEW, "View Quotations & Agreements", "Sites & Parties", "View quotations, table configs, and agreements"),
            new TaskDefinitionDto(QUOTATIONS_MANAGE, "Manage Quotations & Agreements", "Sites & Parties", "Create, clone, convert, or delete quotations & agreements"),

            new TaskDefinitionDto(CHALLANS_VIEW, "View Challans", "Challans & Transfers", "View delivery and receiving challan registers"),
            new TaskDefinitionDto(CHALLANS_ISSUE, "Issue Items (F4)", "Challans & Transfers", "Create, edit, or delete delivery challans"),
            new TaskDefinitionDto(CHALLANS_RECEIVE, "Receive / Excess Items (F5)", "Challans & Transfers", "Create, edit, or delete material returns"),
            new TaskDefinitionDto(CHALLANS_LOST, "Lost / Damaged Items (F6)", "Challans & Transfers", "Record lost or damaged items at sites"),
            new TaskDefinitionDto(KACHA_CHALLAN_VIEW, "View Kacha Challan Tab", "Challans & Transfers", "View isolated Issue & Receive Kacha Challans (excluded from stock)"),
            new TaskDefinitionDto(KACHA_CHALLAN_MANAGE, "Manage Kacha Challans", "Challans & Transfers", "Create, edit, or delete isolated Kacha Challans"),
            new TaskDefinitionDto(SUPERVISOR_PARCHA_VIEW, "View Supervisor Parcha Tab", "Challans & Transfers", "View isolated Supervisor Parcha loading/unloading slips"),
            new TaskDefinitionDto(SUPERVISOR_PARCHA_MANAGE, "Fill / Edit / Delete Supervisor Parcha", "Challans & Transfers", "Create, edit, or delete Supervisor Parcha entries"),
            new TaskDefinitionDto(SUPERVISOR_PARCHA_SUPERVISORS, "Manage Supervisor Names (Owner Default)", "Challans & Transfers", "Add or remove supervisor names in Supervisor Parcha dropdown"),
            new TaskDefinitionDto(SUPERVISOR_PARCHA_DOWNLOAD_IMAGE, "Download Damage/Short Images (Owner Default)", "Challans & Transfers", "Download uploaded damage/short photos and detail cards"),
            new TaskDefinitionDto(SITE_TRANSFER, "Site-to-Site Transfer", "Challans & Transfers", "Transfer rented stock between sites"),

            new TaskDefinitionDto(INVENTORY_VIEW, "View Godown Stock & History", "Inventory & Vendors", "View godown items, daily stock sheet, and stock transactions"),
            new TaskDefinitionDto(INVENTORY_MANAGE, "Add & Edit Godown Items / Categories", "Inventory & Vendors", "Add categories, add items manually, and edit item details/rates"),
            new TaskDefinitionDto(DAILY_STOCK_EDIT, "Edit Daily Godown Sheet", "Inventory & Vendors", "Edit opening, received, and issued values on daily Excel sheet"),
            new TaskDefinitionDto(GODOWN_QTY_DELETE, "Delete / Reset Godown Quantities (Qty Only)", "Inventory & Vendors", "Delete all quantities or specific qty from items without deleting items"),
            new TaskDefinitionDto(GODOWN_ITEM_DELETE, "Delete Godown Items & Categories", "Inventory & Vendors", "Delete individual or all items and categories from Godown & Stock Sheet"),
            new TaskDefinitionDto(PRODUCTION_MANAGE, "Manage Production Entries", "Inventory & Vendors", "Record and delete daily workshop production items"),
            new TaskDefinitionDto(VENDORS_MANAGE, "Manage Vendors", "Inventory & Vendors", "View, add, edit, and delete material vendors"),
            new TaskDefinitionDto(VENDOR_CHALLANS_VIEW, "View Vendor Challans", "Inventory & Vendors", "View purchase, rental material & return-to-vendor challans"),
            new TaskDefinitionDto(VENDOR_CHALLANS_MANAGE, "Manage Vendor Challans", "Inventory & Vendors", "Create, edit, delete purchase, rental & return-to-vendor challans"),

            new TaskDefinitionDto(MASTER_DATA_VIEW, "View Master Data Sheet", "Master Data & Reports", "View monthly master sheet & production tracker"),
            new TaskDefinitionDto(MASTER_DATA_MANAGE, "Manage Master Data Sheet", "Master Data & Reports", "Add, edit, delete, import, or clear monthly master data rows"),
            new TaskDefinitionDto(REPORTS_VIEW, "View Reports & Registers", "Master Data & Reports", "View daily register, monthly billing, and rent charts"),
            new TaskDefinitionDto(GST_REPORTS, "View GSTR-1 & GSTR-3B Reports", "Master Data & Reports", "Access GST filing reports"),

            new TaskDefinitionDto(INVOICES_VIEW, "View Rental Invoices", "Billing & Payments", "View rental invoice register and usage bills"),
            new TaskDefinitionDto(INVOICES_CREATE, "Create Rental & Bulk Invoices (F10)", "Billing & Payments", "Generate single or bulk rental invoices"),
            new TaskDefinitionDto(PAYMENTS_VIEW, "View Payments & Ledger", "Billing & Payments", "View payment register and party-wise ledger"),
            new TaskDefinitionDto(PAYMENTS_RECEIVE, "Receive Payments (F8)", "Billing & Payments", "Record payments and mark invoices paid"),
            new TaskDefinitionDto(OTHER_CHARGES, "Add Other Charges (F9)", "Billing & Payments", "Add loading, transport, or security charges"),
            new TaskDefinitionDto(SALE_INVOICES, "Manage Sale Invoices", "Billing & Payments", "View, create, mark paid, and delete sale invoices"),

            new TaskDefinitionDto(SETTINGS_MANAGE, "Business Profile & Settings", "Settings & Users", "Update company profile, logo/signature, and settings"),
            new TaskDefinitionDto(IMPORT_DATA, "Import / Clear Data", "Settings & Users", "Bulk CSV import or clear workspace records"),
            new TaskDefinitionDto(OWNER_FORCE_DELETE, "Force Delete Linked Items / Sites", "Settings & Users", "Delete any item or site even if linked to challans or bills"),
            new TaskDefinitionDto(USERS_MANAGE, "Staff Users Management", "Settings & Users", "Owner only: create sub-users and toggle access")
    );

    private static final Map<String, String> TASK_LABEL_MAP;
    private static final Set<String> VIEW_TASKS = Set.of(
            SITES_VIEW, PARTIES_VIEW, PARTY_BALANCE_VIEW, QUOTATIONS_VIEW, CHALLANS_VIEW, KACHA_CHALLAN_VIEW,
            SUPERVISOR_PARCHA_VIEW,
            INVENTORY_VIEW, VENDOR_CHALLANS_VIEW, MASTER_DATA_VIEW,
            INVOICES_VIEW, PAYMENTS_VIEW, REPORTS_VIEW, GST_REPORTS
    );

    static {
        Map<String, String> labels = new LinkedHashMap<>();
        for (TaskDefinitionDto t : ALL_TASKS) {
            labels.put(t.key(), t.label());
        }
        TASK_LABEL_MAP = Collections.unmodifiableMap(labels);
    }

    private final ObjectMapper objectMapper;
    private final ShutteringCompanyRepository companyRepository;
    private final StaffUserRepository staffUserRepository;
    private final AuditLogService auditLogService;

    public List<TaskDefinitionDto> allTasks() {
        return ALL_TASKS;
    }

    public Map<String, Boolean> defaultPermissionMap(boolean defaultAllowed) {
        Map<String, Boolean> map = new LinkedHashMap<>();
        for (TaskDefinitionDto t : ALL_TASKS) {
            map.put(t.key(), defaultAllowed);
        }
        return map;
    }

    public Map<String, Boolean> parsePermissions(String json, boolean fallbackDefault) {
        Map<String, Boolean> result = defaultPermissionMap(fallbackDefault);
        if (json == null || json.isBlank()) {
            return result;
        }
        try {
            Map<String, Boolean> parsed = objectMapper.readValue(json, new TypeReference<>() {});
            if (parsed != null) {
                for (TaskDefinitionDto t : ALL_TASKS) {
                    if (parsed.containsKey(t.key()) && parsed.get(t.key()) != null) {
                        result.put(t.key(), parsed.get(t.key()));
                    }
                }
            }
        } catch (Exception ignored) {
            // Fall back to default map if malformed JSON
        }
        return result;
    }

    public String serializePermissions(Map<String, Boolean> input, boolean fallbackDefault) {
        Map<String, Boolean> normalized = defaultPermissionMap(fallbackDefault);
        if (input != null) {
            for (TaskDefinitionDto t : ALL_TASKS) {
                if (input.containsKey(t.key()) && input.get(t.key()) != null) {
                    normalized.put(t.key(), Boolean.TRUE.equals(input.get(t.key())));
                }
            }
        }
        return objectMapper.writeValueAsString(normalized);
    }

    public Map<String, Boolean> effectivePermissions(AppUser user) {
        if (user == null) {
            return defaultPermissionMap(false);
        }
        if (user.getRole() == Role.ADMIN) {
            return defaultPermissionMap(true);
        }
        if (user.getCompany() == null) {
            return defaultPermissionMap(false);
        }

        ShutteringCompany company = companyRepository.findById(user.getCompany().getId()).orElse(user.getCompany());
        Map<String, Boolean> companyPerms = parsePermissions(company.getPermissionsJson(), true);

        if (user.getStaffUserId() == null) {
            return companyPerms;
        }

        Optional<StaffUser> staffOpt = staffUserRepository.findByIdAndCompanyId(user.getStaffUserId(), company.getId());
        if (staffOpt.isEmpty() || !staffOpt.get().isActive()) {
            return defaultPermissionMap(false);
        }

        StaffUser staff = staffOpt.get();
        String staffRole = staff.getPermissionRole() != null ? staff.getPermissionRole().trim().toUpperCase() : "EDITOR";
        Map<String, Boolean> staffAllowed = computeStaffAllowedMap(staffRole, staff.getRestrictedPermissionsJson());

        Map<String, Boolean> effective = new LinkedHashMap<>();
        for (TaskDefinitionDto t : ALL_TASKS) {
            boolean allowed = Boolean.TRUE.equals(companyPerms.get(t.key()))
                    && Boolean.TRUE.equals(staffAllowed.get(t.key()));
            effective.put(t.key(), allowed);
        }
        // Only the company mail owner (staffUserId == null) may manage sub-users & permissions
        effective.put(USERS_MANAGE, false);
        return effective;
    }

    public void requireTask(AppUser user, String taskKey) {
        if (user != null && user.getRole() == Role.ADMIN) {
            return;
        }
        Map<String, Boolean> perms = effectivePermissions(user);
        if (!Boolean.TRUE.equals(perms.get(taskKey))) {
            String label = TASK_LABEL_MAP.getOrDefault(taskKey, taskKey);
            auditLogService.record(
                    user,
                    user != null ? user.getCompany() : null,
                    "SECURITY",
                    "TASK_DENIED",
                    "DENIED",
                    "Blocked restricted task '" + label + "' (" + taskKey + ")"
            );
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "Permission denied: '" + label + "' is disabled by Admin.");
        }
    }

    public void requireAnyTask(AppUser user, String... taskKeys) {
        if (user != null && user.getRole() == Role.ADMIN) {
            return;
        }
        Map<String, Boolean> perms = effectivePermissions(user);
        for (String key : taskKeys) {
            if (Boolean.TRUE.equals(perms.get(key))) {
                return;
            }
        }
        String primaryKey = taskKeys.length > 0 ? taskKeys[0] : "UNKNOWN";
        String label = TASK_LABEL_MAP.getOrDefault(primaryKey, primaryKey);
        auditLogService.record(
                user,
                user != null ? user.getCompany() : null,
                "SECURITY",
                "TASK_DENIED",
                "DENIED",
                "Blocked restricted task '" + label + "' (" + String.join(" | ", taskKeys) + ")"
        );
        throw new ApiException(HttpStatus.FORBIDDEN,
                "Permission denied: '" + label + "' is disabled by Admin.");
    }

    private Map<String, Boolean> computeStaffAllowedMap(String staffRole, String restrictedJson) {
        return switch (staffRole) {
            case "ADMIN" -> defaultPermissionMap(true);
            case "VIEWER" -> {
                Map<String, Boolean> m = defaultPermissionMap(false);
                for (String key : VIEW_TASKS) {
                    m.put(key, true);
                }
                yield m;
            }
            case "EDITOR" -> {
                Map<String, Boolean> m = defaultPermissionMap(true);
                m.put(IMPORT_DATA, false);
                m.put(USERS_MANAGE, false);
                m.put(SETTINGS_MANAGE, false);
                m.put(OWNER_FORCE_DELETE, false);
                m.put(SUPERVISOR_PARCHA_SUPERVISORS, false);
                m.put(SUPERVISOR_PARCHA_DOWNLOAD_IMAGE, false);
                yield m;
            }
            case "RESTRICTED" -> parseRestrictedStaffPermissions(restrictedJson);
            default -> defaultPermissionMap(true);
        };
    }

    private Map<String, Boolean> parseRestrictedStaffPermissions(String restrictedJson) {
        Map<String, Boolean> m = defaultPermissionMap(false);
        if (restrictedJson == null || restrictedJson.isBlank()) {
            return m;
        }
        try {
            List<String> items = objectMapper.readValue(restrictedJson, new TypeReference<>() {});
            if (items == null) return m;
            for (String item : items) {
                if (item == null) continue;
                String trimmed = item.trim();
                if (TASK_LABEL_MAP.containsKey(trimmed)) {
                    m.put(trimmed, true);
                    continue;
                }
                switch (trimmed) {
                    case "Create/Edit Party" -> { m.put(PARTIES_VIEW, true); m.put(PARTIES_MANAGE, true); }
                    case "View Party" -> m.put(PARTIES_VIEW, true);
                    case "Create/Edit Site" -> { m.put(SITES_VIEW, true); m.put(SITES_MANAGE, true); }
                    case "Create/Edit Quotation" -> { m.put(QUOTATIONS_VIEW, true); m.put(QUOTATIONS_MANAGE, true); }
                    case "View Quotation" -> m.put(QUOTATIONS_VIEW, true);
                    case "Create Challan", "Edit Challan" -> {
                        m.put(CHALLANS_VIEW, true);
                        m.put(CHALLANS_ISSUE, true);
                        m.put(CHALLANS_RECEIVE, true);
                        m.put(SITE_TRANSFER, true);
                    }
                    case "View Challan" -> m.put(CHALLANS_VIEW, true);
                    case "Delete Challan" -> { m.put(CHALLANS_VIEW, true); m.put(CHALLANS_LOST, true); }
                    case "View Ledger" -> { m.put(PAYMENTS_VIEW, true); m.put(REPORTS_VIEW, true); m.put(GST_REPORTS, true); }
                    case "View Stock" -> m.put(INVENTORY_VIEW, true);
                    case "Create/Edit Stock" -> { m.put(INVENTORY_VIEW, true); m.put(INVENTORY_MANAGE, true); m.put(VENDORS_MANAGE, true); }
                    case "Delete Stock" -> { m.put(INVENTORY_VIEW, true); m.put(GODOWN_ITEM_DELETE, true); m.put(GODOWN_QTY_DELETE, true); }
                    case "Stock Transactions" -> { m.put(INVENTORY_VIEW, true); m.put(INVENTORY_MANAGE, true); }
                    case "View/Receive Payment", "Delete Payment" -> { m.put(PAYMENTS_VIEW, true); m.put(PAYMENTS_RECEIVE, true); m.put(OTHER_CHARGES, true); }
                    case "Create/Edit Invoice", "Delete Invoice" -> { m.put(INVOICES_VIEW, true); m.put(INVOICES_CREATE, true); m.put(SALE_INVOICES, true); }
                    default -> {}
                }
            }
        } catch (Exception ignored) {
            // Keep all false on malformed JSON
        }
        return m;
    }
}
