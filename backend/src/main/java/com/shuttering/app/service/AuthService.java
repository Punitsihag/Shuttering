package com.shuttering.app.service;

import com.shuttering.app.dto.Dtos.*;
import com.shuttering.app.entity.*;
import com.shuttering.app.exception.ApiException;
import com.shuttering.app.repository.AppUserRepository;
import com.shuttering.app.repository.PlatformBrandingRepository;
import com.shuttering.app.repository.ShutteringCompanyRepository;
import com.shuttering.app.repository.StaffUserRepository;
import com.shuttering.app.security.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final AppUserRepository userRepository;
    private final ShutteringCompanyRepository companyRepository;
    private final PlatformBrandingRepository brandingRepository;
    private final StaffUserRepository staffUserRepository;
    private final TaskPermissionService taskPermissionService;
    private final AuditLogService auditLogService;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    @Value("${app.admin.email:}")
    private String adminEmail;

    public AuthResponse login(LoginRequest req) {
        if (req == null || isBlank(req.email()) || isBlank(req.password())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Email and password are required.");
        }

        String normalizedEmail = req.email().trim().toLowerCase();
        AppUser user = userRepository.findByEmailIgnoreCase(normalizedEmail).orElse(null);
        if (user == null) {
            auditLogService.recordAnonymous(normalizedEmail, null, "SECURITY", "LOGIN_FAILED", "FAILED",
                    "Failed login attempt for unknown email: " + normalizedEmail);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password.");
        }

        if (!user.isActive()) {
            auditLogService.record(user, user.getCompany(), "SECURITY", "LOGIN_BLOCKED_INACTIVE", "DENIED",
                    "Blocked login for deactivated user " + normalizedEmail);
            throw new ApiException(HttpStatus.FORBIDDEN, "Your account has been deactivated.");
        }

        if (user.getCompany() != null && user.getCompany().getStatus() == CompanyStatus.SUSPENDED) {
            auditLogService.record(user, user.getCompany(), "SECURITY", "LOGIN_BLOCKED_SUSPENDED", "DENIED",
                    "Blocked login for suspended company " + user.getCompany().getCompanyName());
            throw new ApiException(HttpStatus.FORBIDDEN, "Your company account is suspended. Contact platform admin.");
        }

        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            auditLogService.record(user, user.getCompany(), "SECURITY", "LOGIN_FAILED", "FAILED",
                    "Invalid password attempt for " + normalizedEmail);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password.");
        }

        auditLogService.record(user, user.getCompany(), "AUTH", "LOGIN", "SUCCESS",
                "Signed in successfully (" + user.getRole().name() + ")");
        String token = jwtService.generateToken(user);
        return new AuthResponse(token, toProfileDto(user));
    }

    @Transactional
    public AuthResponse signupCompany(CompanySignupRequest req) {
        if (req == null
                || isBlank(req.companyName())
                || isBlank(req.ownerName())
                || isBlank(req.email())
                || isBlank(req.phone())
                || isBlank(req.password())) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Company name, owner name, email, phone, and password are required.");
        }

        String normalizedEmail = req.email().trim().toLowerCase();
        if (!isBlank(adminEmail) && normalizedEmail.equalsIgnoreCase(adminEmail.trim())) {
            throw new ApiException(HttpStatus.CONFLICT, "This email is reserved for the platform admin.");
        }

        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)
                || companyRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ApiException(HttpStatus.CONFLICT, "An account with this email already exists.");
        }

        if (req.password().length() < 6) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Password must be at least 6 characters.");
        }

        String defaultPermsJson = brandingRepository.findFirstByOrderByIdAsc()
                .map(PlatformBranding::getDefaultCompanyPermissionsJson)
                .filter(s -> s != null && !s.isBlank())
                .orElseGet(() -> taskPermissionService.serializePermissions(null, true));

        ShutteringCompany company = ShutteringCompany.builder()
                .companyName(req.companyName().trim())
                .ownerName(req.ownerName().trim())
                .email(normalizedEmail)
                .phone(req.phone().trim())
                .gstin(req.gstin() != null ? req.gstin().trim().toUpperCase() : "")
                .address(req.address() != null ? req.address().trim() : "")
                .city(req.city() != null ? req.city().trim() : "")
                .state(req.state() != null ? req.state().trim() : "")
                .status(CompanyStatus.ACTIVE)
                .planType("FREE_TRIAL")
                .permissionsJson(defaultPermsJson)
                .build();
        company = companyRepository.save(company);

        // Always assign Role.COMPANY — only one ADMIN can ever exist in the platform.
        AppUser user = AppUser.builder()
                .email(normalizedEmail)
                .passwordHash(passwordEncoder.encode(req.password()))
                .fullName(req.ownerName().trim())
                .phone(req.phone().trim())
                .role(Role.COMPANY)
                .active(true)
                .company(company)
                .build();
        user = userRepository.save(user);
        auditLogService.record(user, company, "AUTH", "SIGNUP", "SUCCESS",
                "Registered new company '" + company.getCompanyName() + "'");

        String token = jwtService.generateToken(user);
        return new AuthResponse(token, toProfileDto(user));
    }

    @Transactional
    public void changePassword(AppUser user, ChangePasswordRequest req) {
        if (req == null || isBlank(req.currentPassword()) || isBlank(req.newPassword())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Current password and new password are required.");
        }

        AppUser managedUser = userRepository.findById(user.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found."));

        if (!passwordEncoder.matches(req.currentPassword(), managedUser.getPasswordHash())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Current password is incorrect.");
        }

        if (req.newPassword().length() < 8) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "New password must be at least 8 characters.");
        }

        if (!isBlank(req.confirmPassword()) && !req.newPassword().equals(req.confirmPassword())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "New password and confirm password do not match.");
        }

        if (passwordEncoder.matches(req.newPassword(), managedUser.getPasswordHash())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "New password must be different from the current password.");
        }

        managedUser.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        userRepository.save(managedUser);
        auditLogService.record(managedUser, managedUser.getCompany(), "SECURITY", "CHANGE_PASSWORD", "SUCCESS",
                "Updated account password for " + managedUser.getEmail());
    }

    public UserProfileDto toProfileDto(AppUser user) {
        ShutteringCompany c = user.getCompany();
        Map<String, Boolean> allowedTasks = taskPermissionService.effectivePermissions(user);
        boolean isStaff = user.getStaffUserId() != null;
        String staffRole = isStaff && c != null
                ? staffUserRepository.findByIdAndCompanyId(user.getStaffUserId(), c.getId())
                        .map(StaffUser::getPermissionRole)
                        .orElse("EDITOR")
                : (user.getRole() == Role.ADMIN ? "ADMIN" : "OWNER");
        String assignedSupervisorName = isStaff && c != null
                ? staffUserRepository.findByIdAndCompanyId(user.getStaffUserId(), c.getId())
                        .map(s -> s.getAssignedSupervisorName() != null ? s.getAssignedSupervisorName().trim().toUpperCase() : "")
                        .orElse("")
                : "";
        return new UserProfileDto(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.getPhone(),
                user.getRole().name(),
                c != null ? c.getId() : null,
                c != null ? c.getCompanyName() : null,
                c != null ? c.getGstin() : null,
                c != null ? c.getAddress() : null,
                c != null ? c.getCity() : null,
                c != null ? c.getState() : null,
                c != null ? c.getPlanType() : null,
                c != null ? c.getStatus().name() : null,
                allowedTasks,
                isStaff,
                staffRole,
                assignedSupervisorName
        );
    }

    private static boolean isBlank(String s) {
        return s == null || s.trim().isEmpty();
    }
}
