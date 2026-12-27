package com.shuttering.app.config;

import com.shuttering.app.entity.AppUser;
import com.shuttering.app.entity.PlatformBranding;
import com.shuttering.app.entity.Role;
import com.shuttering.app.repository.AppUserRepository;
import com.shuttering.app.repository.PlatformBrandingRepository;
import com.shuttering.app.service.TaskPermissionService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class DataInitializer implements CommandLineRunner {

    private final AppUserRepository userRepository;
    private final PlatformBrandingRepository brandingRepository;
    private final TaskPermissionService taskPermissionService;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.admin.email:}")
    private String adminEmail;

    @Value("${app.admin.initial-password:}")
    private String adminInitialPassword;

    @Override
    @Transactional
    public void run(String... args) {
        if (brandingRepository.findFirstByOrderByIdAsc().isEmpty()) {
            brandingRepository.save(PlatformBranding.builder()
                    .brandName(PlatformBranding.DEFAULT_BRAND_NAME)
                    .defaultCompanyPermissionsJson(
                            taskPermissionService.serializePermissions(null, true))
                    .build());
            log.info("Initialized default branding: {}", PlatformBranding.DEFAULT_BRAND_NAME);
        }

        List<AppUser> admins = userRepository.findByRole(Role.ADMIN);
        if (admins.isEmpty()) {
            if (adminEmail == null || adminEmail.isBlank()
                    || adminInitialPassword == null || adminInitialPassword.isBlank()) {
                throw new IllegalStateException(
                        "No ADMIN account exists in database. Set ADMIN_EMAIL and ADMIN_INITIAL_PASSWORD in your environment or .env file.");
            }
            AppUser admin = AppUser.builder()
                    .email(adminEmail.trim().toLowerCase())
                    .passwordHash(passwordEncoder.encode(adminInitialPassword))
                    .fullName("Admin")
                    .phone("+91 7976757979")
                    .role(Role.ADMIN)
                    .active(true)
                    .company(null)
                    .build();
            userRepository.save(admin);
            log.info("Seeded ADMIN account: {}", admin.getEmail());
        } else {
            log.info("ADMIN account already present: {}", admins.get(0).getEmail());
        }
    }
}
