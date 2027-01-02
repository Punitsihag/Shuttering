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
    public static final String SITES_ADD = "SITES_ADD";
    public static final String SITES_EDIT = "SITES_EDIT";
    public static final String SITES_DELETE = "SITES_DELETE";
    public static final String SITES_MANAGE = "SITES_MANAGE";
    public static final String PARTIES_VIEW = "PARTIES_VIEW";
    public static final String PARTIES_ADD = "PARTIES_ADD";
    public static final String PARTIES_EDIT = "PARTIES_EDIT";
    public static final String PARTIES_DELETE = "PARTIES_DELETE";
    public static final String PARTIES_MANAGE = "PARTIES_MANAGE";
    public static final String QUOTATIONS_VIEW = "QUOTATIONS_VIEW";
    public static final String QUOTATIONS_ADD = "QUOTATIONS_ADD";
    public static final String QUOTATIONS_EDIT = "QUOTATIONS_EDIT";
    public static final String QUOTATIONS_DELETE = "QUOTATIONS_DELETE";
    public static final String QUOTATIONS_MANAGE = "QUOTATIONS_MANAGE";
    public static final String CHALLANS_VIEW = "CHALLANS_VIEW";
    public static final String CHALLANS_ISSUE_ADD = "CHALLANS_ISSUE_ADD";
    public static final String CHALLANS_ISSUE_EDIT = "CHALLANS_ISSUE_EDIT";
    public static final String CHALLANS_ISSUE_DELETE = "CHALLANS_ISSUE_DELETE";
    public static final String CHALLANS_ISSUE = "CHALLANS_ISSUE";
    public static final String CHALLANS_RECEIVE_ADD = "CHALLANS_RECEIVE_ADD";
    public static final String CHALLANS_RECEIVE_EDIT = "CHALLANS_RECEIVE_EDIT";
    public static final String CHALLANS_RECEIVE_DELETE = "CHALLANS_RECEIVE_DELETE";
    public static final String CHALLANS_RECEIVE = "CHALLANS_RECEIVE";
    public static final String CHALLANS_LOST = "CHALLANS_LOST";
    public static final String KACHA_CHALLAN_VIEW = "KACHA_CHALLAN_VIEW";
    public static final String KACHA_CHALLAN_ADD = "KACHA_CHALLAN_ADD";
    public static final String KACHA_CHALLAN_EDIT = "KACHA_CHALLAN_EDIT";
    public static final String KACHA_CHALLAN_DELETE = "KACHA_CHALLAN_DELETE";
    public static final String KACHA_CHALLAN_MANAGE = "KACHA_CHALLAN_MANAGE";
    public static final String SUPERVISOR_PARCHA_VIEW = "SUPERVISOR_PARCHA_VIEW";
    public static final String SUPERVISOR_PARCHA_ADD = "SUPERVISOR_PARCHA_ADD";
    public static final String SUPERVISOR_PARCHA_EDIT = "SUPERVISOR_PARCHA_EDIT";
    public static final String SUPERVISOR_PARCHA_DELETE = "SUPERVISOR_PARCHA_DELETE";
    public static final String SUPERVISOR_PARCHA_MANAGE = "SUPERVISOR_PARCHA_MANAGE";
    public static final String SUPERVISOR_PARCHA_SUPERVISORS = "SUPERVISOR_PARCHA_SUPERVISORS";
    public static final String SUPERVISOR_PARCHA_DOWNLOAD_IMAGE = "SUPERVISOR_PARCHA_DOWNLOAD_IMAGE";
    public static final String SUPERVISOR_PARCHA_ALL_ACCESS = "SUPERVISOR_PARCHA_ALL_ACCESS";
    public static final String SECURITY_GATE_VIEW = "SECURITY_GATE_VIEW";
    public static final String SECURITY_GATE_ADD = "SECURITY_GATE_ADD";
    public static final String SECURITY_GATE_EDIT = "SECURITY_GATE_EDIT";
    public static final String SECURITY_GATE_DELETE = "SECURITY_GATE_DELETE";
    public static final String SECURITY_GATE_MANAGE = "SECURITY_GATE_MANAGE";
    public static final String SECURITY_GATE_DOWNLOAD_IMAGE = "SECURITY_GATE_DOWNLOAD_IMAGE";
    public static final String SITE_TRANSFER = "SITE_TRANSFER";
    public static final String INVENTORY_VIEW = "INVENTORY_VIEW";
    public static final String INVENTORY_ADD = "INVENTORY_ADD";
    public static final String INVENTORY_EDIT = "INVENTORY_EDIT";
    public static final String INVENTORY_MANAGE = "INVENTORY_MANAGE";
    public static final String DAILY_STOCK_EDIT = "DAILY_STOCK_EDIT";
    public static final String GODOWN_QTY_DELETE = "GODOWN_QTY_DELETE";
    public static final String GODOWN_ITEM_DELETE = "GODOWN_ITEM_DELETE";
    public static final String PRODUCTION_ADD = "PRODUCTION_ADD";
    public static final String PRODUCTION_EDIT = "PRODUCTION_EDIT";
    public static final String PRODUCTION_DELETE = "PRODUCTION_DELETE";
    public static final String PRODUCTION_MANAGE = "PRODUCTION_MANAGE";
    public static final String VENDORS_ADD = "VENDORS_ADD";
    public static final String VENDORS_EDIT = "VENDORS_EDIT";
    public static final String VENDORS_DELETE = "VENDORS_DELETE";
    public static final String VENDORS_MANAGE = "VENDORS_MANAGE";
    public static final String VENDOR_CHALLANS_VIEW = "VENDOR_CHALLANS_VIEW";
    public static final String VENDOR_CHALLANS_ADD = "VENDOR_CHALLANS_ADD";
    public static final String VENDOR_CHALLANS_EDIT = "VENDOR_CHALLANS_EDIT";
    public static final String VENDOR_CHALLANS_DELETE = "VENDOR_CHALLANS_DELETE";
    public static final String VENDOR_CHALLANS_MANAGE = "VENDOR_CHALLANS_MANAGE";
    public static final String MASTER_DATA_VIEW = "MASTER_DATA_VIEW";
    public static final String MASTER_DATA_ADD = "MASTER_DATA_ADD";
    public static final String MASTER_DATA_EDIT = "MASTER_DATA_EDIT";
    public static final String MASTER_DATA_DELETE = "MASTER_DATA_DELETE";
    public static final String MASTER_DATA_MANAGE = "MASTER_DATA_MANAGE";
    public static final String PARTY_BALANCE_VIEW = "PARTY_BALANCE_VIEW";
    public static final String OWNER_FORCE_DELETE = "OWNER_FORCE_DELETE";
    public static final String INVOICES_VIEW = "INVOICES_VIEW";
    public static final String INVOICES_CREATE = "INVOICES_CREATE";
    public static final String PAYMENTS_VIEW = "PAYMENTS_VIEW";
    public static final String PAYMENTS_RECEIVE = "PAYMENTS_RECEIVE";
    public static final String OTHER_CHARGES = "OTHER_CHARGES";
    public static final String SALE_INVOICES_ADD = "SALE_INVOICES_ADD";
    public static final String SALE_INVOICES_EDIT = "SALE_INVOICES_EDIT";
    public static final String SALE_INVOICES_DELETE = "SALE_INVOICES_DELETE";
    public static final String SALE_INVOICES = "SALE_INVOICES";
    public static final String REPORTS_VIEW = "REPORTS_VIEW";
    public static final String GST_REPORTS = "GST_REPORTS";
    public static final String SETTINGS_MANAGE = "SETTINGS_MANAGE";
    public static final String IMPORT_DATA = "IMPORT_DATA";
    public static final String USERS_MANAGE = "USERS_MANAGE";

    private static final List<TaskDefinitionDto> ALL_TASKS = List.of(
            new TaskDefinitionDto(SITES_VIEW, "View Sites", "Sites & Parties", "View active/closed sites and pending stock summary"),
            new TaskDefinitionDto(SITES_ADD, "Add Sites", "Sites & Parties", "Create new site accounts"),
            new TaskDefinitionDto(SITES_EDIT, "Edit Sites", "Sites & Parties", "Edit or close/reopen site accounts"),
            new TaskDefinitionDto(SITES_DELETE, "Delete Sites", "Sites & Parties", "Delete site accounts"),
            new TaskDefinitionDto(SITES_MANAGE, "Add / Edit / Delete Sites", "Sites & Parties", "Legacy combined manage sites"),
            new TaskDefinitionDto(PARTIES_VIEW, "View Parties", "Sites & Parties", "View customer party directory"),
            new TaskDefinitionDto(PARTIES_ADD, "Add Parties", "Sites & Parties", "Create new parties"),
            new TaskDefinitionDto(PARTIES_EDIT, "Edit Parties", "Sites & Parties", "Edit party details and status"),
            new TaskDefinitionDto(PARTIES_DELETE, "Delete Parties", "Sites & Parties", "Delete parties"),
            new TaskDefinitionDto(PARTIES_MANAGE, "Add / Edit / Delete Parties", "Sites & Parties", "Legacy combined manage parties"),
            new TaskDefinitionDto(PARTY_BALANCE_VIEW, "View Party Balance Sheet", "Sites & Parties", "Access live party-wise dispatch, return & balance sheet"),
            new TaskDefinitionDto(QUOTATIONS_VIEW, "View Quotations & Agreements", "Sites & Parties", "View quotations, table configs, and agreements"),
            new TaskDefinitionDto(QUOTATIONS_ADD, "Add Quotations & Agreements", "Sites & Parties", "Create or clone quotations and agreements"),
            new TaskDefinitionDto(QUOTATIONS_EDIT, "Edit Quotations & Agreements", "Sites & Parties", "Edit or convert quotations to agreements"),
            new TaskDefinitionDto(QUOTATIONS_DELETE, "Delete Quotations & Agreements", "Sites & Parties", "Delete quotations and agreements"),
            new TaskDefinitionDto(QUOTATIONS_MANAGE, "Manage Quotations & Agreements", "Sites & Parties", "Legacy combined manage quotations"),

            new TaskDefinitionDto(CHALLANS_VIEW, "View Challans", "Challans & Transfers", "View delivery and receiving challan registers"),
            new TaskDefinitionDto(CHALLANS_ISSUE_ADD, "Fill / Add Issue Challans", "Challans & Transfers", "Create new delivery challans"),
            new TaskDefinitionDto(CHALLANS_ISSUE_EDIT, "Edit Issue Challans", "Challans & Transfers", "Edit or transfer delivery challans"),
            new TaskDefinitionDto(CHALLANS_ISSUE_DELETE, "Delete Issue Challans", "Challans & Transfers", "Delete delivery challans"),
            new TaskDefinitionDto(CHALLANS_ISSUE, "Issue Items (F4)", "Challans & Transfers", "Legacy combined issue challans"),
            new TaskDefinitionDto(CHALLANS_RECEIVE_ADD, "Fill / Add Receive Challans", "Challans & Transfers", "Create new receiving/excess challans"),
            new TaskDefinitionDto(CHALLANS_RECEIVE_EDIT, "Edit Receive Challans", "Challans & Transfers", "Edit or transfer receiving challans"),
            new TaskDefinitionDto(CHALLANS_RECEIVE_DELETE, "Delete Receive Challans", "Challans & Transfers", "Delete receiving challans"),
            new TaskDefinitionDto(CHALLANS_RECEIVE, "Receive / Excess Items (F5)", "Challans & Transfers", "Legacy combined receive challans"),
            new TaskDefinitionDto(CHALLANS_LOST, "Lost / Damaged Items (F6)", "Challans & Transfers", "Record lost or damaged items at sites"),
            new TaskDefinitionDto(KACHA_CHALLAN_VIEW, "View Kacha Challan Tab", "Challans & Transfers", "View isolated Issue & Receive Kacha Challans (excluded from stock)"),
            new TaskDefinitionDto(KACHA_CHALLAN_ADD, "Fill / Add Kacha Challans", "Challans & Transfers", "Create new isolated Kacha Challans"),
            new TaskDefinitionDto(KACHA_CHALLAN_EDIT, "Edit Kacha Challans", "Challans & Transfers", "Edit isolated Kacha Challans"),
            new TaskDefinitionDto(KACHA_CHALLAN_DELETE, "Delete Kacha Challans", "Challans & Transfers", "Delete isolated Kacha Challans"),
            new TaskDefinitionDto(KACHA_CHALLAN_MANAGE, "Manage Kacha Challans", "Challans & Transfers", "Legacy combined manage Kacha Challans"),
            new TaskDefinitionDto(SUPERVISOR_PARCHA_VIEW, "View Supervisor Parcha Tab", "Challans & Transfers", "View isolated Supervisor Parcha loading/unloading slips"),
            new TaskDefinitionDto(SUPERVISOR_PARCHA_ADD, "Fill / Add Supervisor Parcha", "Challans & Transfers", "Fill new Supervisor Parcha slips"),
            new TaskDefinitionDto(SUPERVISOR_PARCHA_EDIT, "Edit Supervisor Parcha", "Challans & Transfers", "Edit Supervisor Parcha slips"),
            new TaskDefinitionDto(SUPERVISOR_PARCHA_DELETE, "Delete Supervisor Parcha", "Challans & Transfers", "Delete Supervisor Parcha slips"),
            new TaskDefinitionDto(SUPERVISOR_PARCHA_MANAGE, "Fill / Edit / Delete Supervisor Parcha", "Challans & Transfers", "Legacy combined manage Supervisor Parcha"),
            new TaskDefinitionDto(SUPERVISOR_PARCHA_SUPERVISORS, "Manage Supervisor Names (Owner Default)", "Challans & Transfers", "Add or remove supervisor names in Supervisor Parcha dropdown"),
            new TaskDefinitionDto(SUPERVISOR_PARCHA_DOWNLOAD_IMAGE, "Download Damage/Short Images (Owner Default)", "Challans & Transfers", "Download uploaded damage/short photos and detail cards"),
            new TaskDefinitionDto(SUPERVISOR_PARCHA_ALL_ACCESS, "Edit/Delete All Supervisors' Parchas & Switch Name (Owner Default)", "Challans & Transfers", "Allow editing/deleting other supervisors' records and changing Supervisor Name"),
            new TaskDefinitionDto(SECURITY_GATE_VIEW, "View Security Gate Register Tab", "Challans & Transfers", "View isolated Godown Security Gate Register"),
            new TaskDefinitionDto(SECURITY_GATE_ADD, "Fill / Add Security Gate Entries", "Challans & Transfers", "Record vehicle entry (IN) and upload/capture photo"),
            new TaskDefinitionDto(SECURITY_GATE_EDIT, "Edit / Mark Exit (OUT) Security Gate Entries", "Challans & Transfers", "Edit entry details, mark vehicle OUT, and upload exit photo"),
            new TaskDefinitionDto(SECURITY_GATE_DELETE, "Delete Security Gate Entries", "Challans & Transfers", "Delete entries from Security Gate Register"),
            new TaskDefinitionDto(SECURITY_GATE_MANAGE, "Fill / Edit / Delete Security Gate Register", "Challans & Transfers", "Legacy combined manage Security Gate Register"),
            new TaskDefinitionDto(SECURITY_GATE_DOWNLOAD_IMAGE, "Download Security Gate Vehicle Images (Owner Default)", "Challans & Transfers", "Download IN/OUT vehicle photos and detail cards"),
            new TaskDefinitionDto(SITE_TRANSFER, "Site-to-Site Transfer", "Challans & Transfers", "Transfer rented stock between sites"),

            new TaskDefinitionDto(INVENTORY_VIEW, "View Godown Stock & History", "Inventory & Vendors", "View godown items, daily stock sheet, and stock transactions"),
            new TaskDefinitionDto(INVENTORY_ADD, "Add Godown Items / Categories", "Inventory & Vendors", "Add categories and items manually"),
            new TaskDefinitionDto(INVENTORY_EDIT, "Edit Godown Items / Categories", "Inventory & Vendors", "Edit item details and rates"),
            new TaskDefinitionDto(INVENTORY_MANAGE, "Add & Edit Godown Items / Categories", "Inventory & Vendors", "Legacy combined add/edit items"),
            new TaskDefinitionDto(DAILY_STOCK_EDIT, "Edit Daily Godown Sheet", "Inventory & Vendors", "Edit opening, received, and issued values on daily Excel sheet"),
            new TaskDefinitionDto(GODOWN_QTY_DELETE, "Delete / Reset Godown Quantities (Qty Only)", "Inventory & Vendors", "Delete all quantities or specific qty from items without deleting items"),
            new TaskDefinitionDto(GODOWN_ITEM_DELETE, "Delete Godown Items & Categories", "Inventory & Vendors", "Delete individual or all items and categories from Godown & Stock Sheet"),
            new TaskDefinitionDto(PRODUCTION_ADD, "Fill / Add Production Entries", "Inventory & Vendors", "Add workshop production entries"),
            new TaskDefinitionDto(PRODUCTION_EDIT, "Edit Production Entries", "Inventory & Vendors", "Edit workshop production entries"),
            new TaskDefinitionDto(PRODUCTION_DELETE, "Delete Production Entries", "Inventory & Vendors", "Delete workshop production entries"),
            new TaskDefinitionDto(PRODUCTION_MANAGE, "Manage Production Entries", "Inventory & Vendors", "Legacy combined manage production"),
            new TaskDefinitionDto(VENDORS_ADD, "Add Vendors", "Inventory & Vendors", "Add new material vendors"),
            new TaskDefinitionDto(VENDORS_EDIT, "Edit Vendors", "Inventory & Vendors", "Edit vendor details and status"),
            new TaskDefinitionDto(VENDORS_DELETE, "Delete Vendors", "Inventory & Vendors", "Delete material vendors"),
            new TaskDefinitionDto(VENDORS_MANAGE, "Manage Vendors", "Inventory & Vendors", "Legacy combined manage vendors"),
            new TaskDefinitionDto(VENDOR_CHALLANS_VIEW, "View Vendor Challans", "Inventory & Vendors", "View purchase, rental material & return-to-vendor challans"),
            new TaskDefinitionDto(VENDOR_CHALLANS_ADD, "Fill / Add Vendor Challans", "Inventory & Vendors", "Create vendor challans"),
            new TaskDefinitionDto(VENDOR_CHALLANS_EDIT, "Edit Vendor Challans", "Inventory & Vendors", "Edit vendor challans"),
            new TaskDefinitionDto(VENDOR_CHALLANS_DELETE, "Delete Vendor Challans", "Inventory & Vendors", "Delete vendor challans"),
            new TaskDefinitionDto(VENDOR_CHALLANS_MANAGE, "Manage Vendor Challans", "Inventory & Vendors", "Legacy combined manage vendor challans"),

            new TaskDefinitionDto(MASTER_DATA_VIEW, "View Master Data Sheet", "Master Data & Reports", "View monthly master sheet & production tracker"),
            new TaskDefinitionDto(MASTER_DATA_ADD, "Fill / Add Master Data Rows", "Master Data & Reports", "Add or import monthly master data rows"),
            new TaskDefinitionDto(MASTER_DATA_EDIT, "Edit Master Data Rows", "Master Data & Reports", "Edit monthly master data rows"),
            new TaskDefinitionDto(MASTER_DATA_DELETE, "Delete Master Data Rows", "Master Data & Reports", "Delete or clear monthly master data rows"),
            new TaskDefinitionDto(MASTER_DATA_MANAGE, "Manage Master Data Sheet", "Master Data & Reports", "Legacy combined manage master data"),
            new TaskDefinitionDto(REPORTS_VIEW, "View Reports & Registers", "Master Data & Reports", "View daily register, monthly billing, and rent charts"),
            new TaskDefinitionDto(GST_REPORTS, "View GSTR-1 & GSTR-3B Reports", "Master Data & Reports", "Access GST filing reports"),

            new TaskDefinitionDto(INVOICES_VIEW, "View Rental Invoices", "Billing & Payments", "View rental invoice register and usage bills"),
            new TaskDefinitionDto(INVOICES_CREATE, "Create Rental & Bulk Invoices (F10)", "Billing & Payments", "Generate single or bulk rental invoices"),
            new TaskDefinitionDto(PAYMENTS_VIEW, "View Payments & Ledger", "Billing & Payments", "View payment register and party-wise ledger"),
            new TaskDefinitionDto(PAYMENTS_RECEIVE, "Receive Payments (F8)", "Billing & Payments", "Record payments and mark invoices paid"),
            new TaskDefinitionDto(OTHER_CHARGES, "Add Other Charges (F9)", "Billing & Payments", "Add loading, transport, or security charges"),
            new TaskDefinitionDto(SALE_INVOICES_ADD, "Fill / Add Sale Invoices", "Billing & Payments", "Create new sale invoices"),
            new TaskDefinitionDto(SALE_INVOICES_EDIT, "Edit Sale Invoices", "Billing & Payments", "Edit or mark sale invoices paid"),
            new TaskDefinitionDto(SALE_INVOICES_DELETE, "Delete Sale Invoices", "Billing & Payments", "Delete sale invoices"),
            new TaskDefinitionDto(SALE_INVOICES, "Manage Sale Invoices", "Billing & Payments", "Legacy combined manage sale invoices"),

            new TaskDefinitionDto(SETTINGS_MANAGE, "Business Profile & Settings", "Settings & Users", "Update company profile, logo/signature, and settings"),
            new TaskDefinitionDto(IMPORT_DATA, "Import / Clear Data", "Settings & Users", "Bulk CSV import or clear workspace records"),
            new TaskDefinitionDto(OWNER_FORCE_DELETE, "Force Delete Linked Items / Sites", "Settings & Users", "Delete any item or site even if linked to challans or bills"),
            new TaskDefinitionDto(USERS_MANAGE, "Staff Users Management", "Settings & Users", "Owner only: create sub-users and toggle access")
    );

    private static final Map<String, String> TASK_LABEL_MAP;
    private static final Set<String> VIEW_TASKS = Set.of(
            SITES_VIEW, PARTIES_VIEW, PARTY_BALANCE_VIEW, QUOTATIONS_VIEW, CHALLANS_VIEW, KACHA_CHALLAN_VIEW,
            SUPERVISOR_PARCHA_VIEW, SECURITY_GATE_VIEW,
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
                m.put(SUPERVISOR_PARCHA_ALL_ACCESS, false);
                m.put(SECURITY_GATE_DOWNLOAD_IMAGE, false);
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
        syncGranularParents(m);
        return m;
    }

    private static final Map<String, List<String>> PARENT_TO_CHILDREN = Map.ofEntries(
            Map.entry(SITES_MANAGE, List.of(SITES_ADD, SITES_EDIT, SITES_DELETE)),
            Map.entry(PARTIES_MANAGE, List.of(PARTIES_ADD, PARTIES_EDIT, PARTIES_DELETE)),
            Map.entry(QUOTATIONS_MANAGE, List.of(QUOTATIONS_ADD, QUOTATIONS_EDIT, QUOTATIONS_DELETE)),
            Map.entry(CHALLANS_ISSUE, List.of(CHALLANS_ISSUE_ADD, CHALLANS_ISSUE_EDIT, CHALLANS_ISSUE_DELETE)),
            Map.entry(CHALLANS_RECEIVE, List.of(CHALLANS_RECEIVE_ADD, CHALLANS_RECEIVE_EDIT, CHALLANS_RECEIVE_DELETE)),
            Map.entry(KACHA_CHALLAN_MANAGE, List.of(KACHA_CHALLAN_ADD, KACHA_CHALLAN_EDIT, KACHA_CHALLAN_DELETE)),
            Map.entry(SUPERVISOR_PARCHA_MANAGE, List.of(SUPERVISOR_PARCHA_ADD, SUPERVISOR_PARCHA_EDIT, SUPERVISOR_PARCHA_DELETE)),
            Map.entry(SECURITY_GATE_MANAGE, List.of(SECURITY_GATE_ADD, SECURITY_GATE_EDIT, SECURITY_GATE_DELETE)),
            Map.entry(INVENTORY_MANAGE, List.of(INVENTORY_ADD, INVENTORY_EDIT)),
            Map.entry(PRODUCTION_MANAGE, List.of(PRODUCTION_ADD, PRODUCTION_EDIT, PRODUCTION_DELETE)),
            Map.entry(VENDORS_MANAGE, List.of(VENDORS_ADD, VENDORS_EDIT, VENDORS_DELETE)),
            Map.entry(VENDOR_CHALLANS_MANAGE, List.of(VENDOR_CHALLANS_ADD, VENDOR_CHALLANS_EDIT, VENDOR_CHALLANS_DELETE)),
            Map.entry(MASTER_DATA_MANAGE, List.of(MASTER_DATA_ADD, MASTER_DATA_EDIT, MASTER_DATA_DELETE)),
            Map.entry(SALE_INVOICES, List.of(SALE_INVOICES_ADD, SALE_INVOICES_EDIT, SALE_INVOICES_DELETE))
    );

    private void syncGranularParents(Map<String, Boolean> m) {
        for (Map.Entry<String, List<String>> e : PARENT_TO_CHILDREN.entrySet()) {
            String parent = e.getKey();
            List<String> children = e.getValue();
            boolean anyChildTrue = children.stream().anyMatch(c -> Boolean.TRUE.equals(m.get(c)));
            boolean parentTrue = Boolean.TRUE.equals(m.get(parent));
            if (anyChildTrue) {
                m.put(parent, true);
            } else if (parentTrue) {
                for (String c : children) m.put(c, true);
            }
        }
    }
}
