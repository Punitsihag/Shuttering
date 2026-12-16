package com.shuttering.app;

import com.shuttering.app.dto.Dtos.*;
import com.shuttering.app.entity.Role;
import com.shuttering.app.repository.AppUserRepository;
import com.shuttering.app.service.AuthService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class AppApplicationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private AppUserRepository userRepository;

    @Autowired
    private AuthService authService;

    @Test
    void fullAdminAndCompanyErpWorkflows() throws Exception {
        // 0. Health endpoints
        mockMvc.perform(get("/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.database").value("UP"));

        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.service").value("shutteringapp-backend"));

        // 1. Single ADMIN seeded
        var admins = userRepository.findByRole(Role.ADMIN);
        assertThat(admins).hasSize(1);
        assertThat(admins.get(0).getEmail()).isEqualTo("test-admin@example.com");

        // 2. Admin login
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"test-admin@example.com\",\"password\":\"TestOnlyAdminPassword123!\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.role").value("ADMIN"));

        // 3. Company signup
        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "companyName": "Jaat Corp",
                                  "ownerName": "Sahil",
                                  "email": "jaatcorp@example.com",
                                  "phone": "9876543210",
                                  "gstin": "23AABCJ1234K1Z5",
                                  "city": "Bhopal",
                                  "state": "MADHYA PRADESH",
                                  "password": "CompanyPass123"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.role").value("COMPANY"));

        String token = authService.login(new LoginRequest("jaatcorp@example.com", "CompanyPass123")).token();

        // 4. Parties, Vendors, Inventory, Sites, Quotations
        mockMvc.perform(post("/api/company/parties")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Metro Infra\",\"phone\":\"9988776655\",\"gstin\":\"23AABCM1111C1Z2\"}"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/company/vendors")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Steel India Suppliers\",\"phone\":\"9811122233\"}"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/company/inventory")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"itemName\":\"MS Plate 2x3\",\"category\":\"Plates\",\"availableQty\":200,\"unitWeightKg\":14.5,\"dailyRate\":2.5}"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/company/sites")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"partyName\":\"Metro Infra\",\"siteName\":\"Site A - Bhopal\"}"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/company/sites")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"partyName\":\"Metro Infra\",\"siteName\":\"Site B - Indore\"}"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/company/quotations")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"partyName\":\"Metro Infra\",\"siteName\":\"Site A\",\"itemSummary\":\"MS Plate 2x3\",\"estimatedQty\":100,\"ratePerDay\":2.5}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.quotationNumber").value("QT-0001"));

        // 5. Issue, Site-to-Site Transfer, Other Charges, Bulk Invoices, Sale Invoice, Reports, GST, Settings
        mockMvc.perform(post("/api/company/challans")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"siteId\":1,\"inventoryItemId\":1,\"type\":\"ISSUE\",\"quantity\":50}"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/company/site-transfer")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fromSiteId\":1,\"toSiteId\":2,\"inventoryItemId\":1,\"quantity\":20}"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/company/other-charges")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"siteId\":1,\"chargeType\":\"TRANSPORT\",\"description\":\"Tempo freight\",\"amount\":1500,\"gstPercent\":0}"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/company/invoices/bulk")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"gstPercent\":18}"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/company/sale-invoices")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"partyName\":\"Local Contractor\",\"itemName\":\"Scrap Plates\",\"quantity\":10,\"unitPrice\":500,\"gstPercent\":18}"))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/company/reports/daily-register")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/company/reports/party-wise-pending")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/company/reports/gstr1")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/company/reports/gstr3b")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/company/settings")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/company/staff-users")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Ramesh Yard\",\"phone\":\"9000011111\",\"permissionRole\":\"EDITOR\"}"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/company/import-data")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetType\":\"INVENTORY\",\"csvText\":\"Ledger 1.5m,Scaffolding,150,5.8,1.2\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.importedCount").value(1));
    }
}
