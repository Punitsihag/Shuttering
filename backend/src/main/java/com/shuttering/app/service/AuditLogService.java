package com.shuttering.app.service;

import com.shuttering.app.entity.AppUser;
import com.shuttering.app.entity.AuditLog;
import com.shuttering.app.entity.Role;
import com.shuttering.app.entity.ShutteringCompany;
import com.shuttering.app.repository.AuditLogRepository;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/**
 * Records security and operational activity in an independent transaction so
 * denied/failed attempts still persist when controllers throw exceptions.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class AuditLogService {

    private final AuditLogRepository auditLogRepository;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(
            AppUser actor,
            ShutteringCompany targetCompany,
            String category,
            String action,
            String status,
            String summary) {
        ShutteringCompany company = targetCompany != null
                ? targetCompany
                : (actor != null ? actor.getCompany() : null);
        String email = actor != null && actor.getEmail() != null ? actor.getEmail() : "system";
        String role = resolveRoleLabel(actor);
        persist(company, email, role, category, action, status, summary);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordAnonymous(
            String email,
            ShutteringCompany company,
            String category,
            String action,
            String status,
            String summary) {
        String safeEmail = (email != null && !email.isBlank()) ? email.trim().toLowerCase() : "unknown";
        persist(company, safeEmail, "ANONYMOUS", category, action, status, summary);
    }

    private void persist(
            ShutteringCompany company,
            String actorEmail,
            String actorRole,
            String category,
            String action,
            String status,
            String summary) {
        try {
            String ip = "";
            String method = "";
            String path = "";
            if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs) {
                HttpServletRequest req = attrs.getRequest();
                ip = extractIp(req);
                method = req.getMethod();
                path = req.getRequestURI();
            }

            AuditLog entry = AuditLog.builder()
                    .companyId(company != null ? company.getId() : null)
                    .companyName(company != null ? company.getCompanyName() : "Platform")
                    .actorEmail(truncate(actorEmail, 180))
                    .actorRole(truncate(actorRole, 40))
                    .category(truncate(category, 40))
                    .action(truncate(action, 80))
                    .status(truncate(status, 20))
                    .summary(truncate(summary, 1000))
                    .ipAddress(truncate(ip, 80))
                    .httpMethod(truncate(method, 12))
                    .requestPath(truncate(path, 250))
                    .build();
            auditLogRepository.save(entry);
        } catch (Exception ex) {
            log.warn("Failed to write audit log ({}): {}", action, ex.getMessage());
        }
    }

    private static String resolveRoleLabel(AppUser actor) {
        if (actor == null || actor.getRole() == null) return "SYSTEM";
        if (actor.getRole() == Role.ADMIN) return "ADMIN";
        return actor.getStaffUserId() != null ? "STAFF" : "OWNER";
    }

    private static String extractIp(HttpServletRequest req) {
        String xff = req.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            return xff.split(",")[0].trim();
        }
        String realIp = req.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) {
            return realIp.trim();
        }
        return req.getRemoteAddr() != null ? req.getRemoteAddr() : "";
    }

    private static String truncate(String s, int max) {
        if (s == null) return "";
        return s.length() <= max ? s : s.substring(0, max);
    }
}
