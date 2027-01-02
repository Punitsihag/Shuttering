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
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class DataInitializer implements CommandLineRunner {

    private final AppUserRepository userRepository;
    private final PlatformBrandingRepository brandingRepository;
    private final TaskPermissionService taskPermissionService;
    private final PasswordEncoder passwordEncoder;
    private final DataSource dataSource;
    private final JdbcTemplate jdbcTemplate;

    @Value("${app.admin.email:}")
    private String adminEmail;

    @Value("${app.admin.initial-password:}")
    private String adminInitialPassword;

    @Override
    public void run(String... args) {
        migrateSupervisorParchaOidColumnsToText();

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

    /**
     * Legacy @Lob deploys on PostgreSQL can create `oid` columns that trigger
     * "Unable to access lob stream" when read without active LOB streams.
     * Safely converts any existing `oid` column on `supervisor_parchas` to plain `text`.
     */
    private void migrateSupervisorParchaOidColumnsToText() {
        try (Connection conn = dataSource.getConnection()) {
            String product = conn.getMetaData().getDatabaseProductName();
            if (product == null || !product.toLowerCase().contains("postgresql")) {
                return;
            }
        } catch (Exception ex) {
            log.debug("Skipping PostgreSQL oid->text check: {}", ex.getMessage());
            return;
        }

        for (String col : List.of("items_json", "kata_parchi_image_data_url")) {
            try {
                List<String> types = jdbcTemplate.queryForList(
                        """
                        SELECT data_type
                        FROM information_schema.columns
                        WHERE table_schema = current_schema()
                          AND table_name = 'supervisor_parchas'
                          AND column_name = ?
                        """,
                        String.class,
                        col
                );
                if (!types.isEmpty() && "oid".equalsIgnoreCase(types.get(0))) {
                    jdbcTemplate.execute(
                            "ALTER TABLE supervisor_parchas ALTER COLUMN " + col +
                                    " TYPE text USING (CASE WHEN " + col + " IS NULL THEN NULL ELSE convert_from(lo_get(" + col + "), 'UTF8') END)"
                    );
                    log.info("Migrated supervisor_parchas.{} from oid to text.", col);
                }
            } catch (Exception ex) {
                log.warn("Could not migrate supervisor_parchas.{} from oid to text: {}", col, ex.getMessage());
            }
        }
    }
}
