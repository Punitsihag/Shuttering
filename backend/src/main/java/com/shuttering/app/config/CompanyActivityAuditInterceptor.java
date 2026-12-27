package com.shuttering.app.config;

import com.shuttering.app.entity.AppUser;
import com.shuttering.app.service.AuditLogService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.util.Set;

/**
 * Automatically audits all company mutation requests (POST/PUT/PATCH/DELETE)
 * under /api/company/** with category, action label, and outcome status.
 */
@Component
@RequiredArgsConstructor
public class CompanyActivityAuditInterceptor implements HandlerInterceptor {

    private static final Set<String> MUTATION_METHODS = Set.of("POST", "PUT", "PATCH", "DELETE");
    private final AuditLogService auditLogService;

    @Override
    public void afterCompletion(
            HttpServletRequest request,
            HttpServletResponse response,
            Object handler,
            Exception ex) {
        String method = request.getMethod();
        if (method == null || !MUTATION_METHODS.contains(method.toUpperCase())) {
            return;
        }
        String uri = request.getRequestURI();
        if (uri == null || !uri.startsWith("/api/company")) {
            return;
        }
        int status = response.getStatus();
        // 403 permission denials are already recorded by TaskPermissionService
        if (status == 403) {
            return;
        }

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof AppUser user)) {
            return;
        }

        String outcome = (ex == null && status >= 200 && status < 300) ? "SUCCESS" : "FAILED";
        Meta meta = classify(method.toUpperCase(), uri);
        String summary = meta.summary() + ("FAILED".equals(outcome) ? " (HTTP " + status + ")" : "");
        auditLogService.record(user, user.getCompany(), meta.category(), meta.action(), outcome, summary);
    }

    private static Meta classify(String method, String uri) {
        if (uri.contains("/sites")) {
            return new Meta("SITES", actionName(method, "SITE"), verb(method) + " site account");
        }
        if (uri.contains("/parties")) {
            return new Meta("SITES", actionName(method, "PARTY"), verb(method) + " party record");
        }
        if (uri.contains("/vendors")) {
            return new Meta("INVENTORY", actionName(method, "VENDOR"), verb(method) + " vendor record");
        }
        if (uri.contains("/item-categories")) {
            return new Meta("INVENTORY", actionName(method, "CATEGORY"), verb(method) + " product category");
        }
        if (uri.contains("/inventory")) {
            return new Meta("INVENTORY", actionName(method, "PRODUCT"), verb(method) + " godown product");
        }
        if (uri.contains("/stock-transactions")) {
            return new Meta("INVENTORY", actionName(method, "STOCK_TX"), verb(method) + " stock transaction");
        }
        if (uri.contains("/challans")) {
            return new Meta("CHALLANS", actionName(method, "CHALLAN"), verb(method) + " material challan");
        }
        if (uri.contains("/site-transfer")) {
            return new Meta("CHALLANS", "SITE_TRANSFER", "Executed site-to-site stock transfer");
        }
        if (uri.contains("/sale-invoices")) {
            return new Meta("BILLING", actionName(method, "SALE_INVOICE"), verb(method) + " sale invoice");
        }
        if (uri.contains("/invoices")) {
            return new Meta("BILLING", actionName(method, "INVOICE"), verb(method) + " rental invoice");
        }
        if (uri.contains("/payments")) {
            return new Meta("BILLING", actionName(method, "PAYMENT"), verb(method) + " payment record");
        }
        if (uri.contains("/other-charges")) {
            return new Meta("BILLING", actionName(method, "OTHER_CHARGE"), verb(method) + " other charge");
        }
        if (uri.contains("/quotations")) {
            return new Meta("SITES", actionName(method, "QUOTATION"), verb(method) + " quotation");
        }
        if (uri.contains("/agreements")) {
            return new Meta("SITES", actionName(method, "AGREEMENT"), verb(method) + " agreement");
        }
        if (uri.contains("/staff-users")) {
            return new Meta("USERS", actionName(method, "STAFF_USER"), verb(method) + " staff user");
        }
        if (uri.contains("/settings/media")) {
            return new Meta("SETTINGS", "DELETE".equals(method) ? "REMOVE_MEDIA" : "UPLOAD_MEDIA",
                    "DELETE".equals(method) ? "Removed company logo/signature from Cloudinary" : "Uploaded company logo/signature to Cloudinary");
        }
        if (uri.contains("/settings") || uri.contains("/profile")) {
            return new Meta("SETTINGS", "UPDATE_SETTINGS", "Updated company profile or settings");
        }
        if (uri.contains("/import-data/clear-all")) {
            return new Meta("SECURITY", "CLEAR_ALL_DATA", "Cleared all company workspace data");
        }
        if (uri.contains("/import-data")) {
            return new Meta("SETTINGS", "IMPORT_DATA", "Imported CSV workspace records");
        }
        return new Meta("OPERATIONS", method + "_COMPANY_API", method + " " + uri);
    }

    private static String actionName(String method, String noun) {
        return switch (method) {
            case "POST" -> "CREATE_" + noun;
            case "PUT", "PATCH" -> "UPDATE_" + noun;
            case "DELETE" -> "DELETE_" + noun;
            default -> method + "_" + noun;
        };
    }

    private static String verb(String method) {
        return switch (method) {
            case "POST" -> "Created";
            case "PUT", "PATCH" -> "Updated";
            case "DELETE" -> "Deleted";
            default -> method;
        };
    }

    private record Meta(String category, String action, String summary) {}
}
