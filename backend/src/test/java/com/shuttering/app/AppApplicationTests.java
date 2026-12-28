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

    @Test
    @org.springframework.test.annotation.DirtiesContext(methodMode = org.springframework.test.annotation.DirtiesContext.MethodMode.AFTER_METHOD)
    void godownExcelRolloverProductionAndSubUserPermissions() throws Exception {
        // 1. Register dedicated company owner
        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "companyName": "Skywinn Chandigarh Test",
                                  "ownerName": "Punit",
                                  "email": "chandigarh-owner@example.com",
                                  "phone": "9876500001",
                                  "password": "OwnerPass123"
                                }
                                """))
                .andExpect(status().isCreated());

        String ownerToken = authService.login(new LoginRequest("chandigarh-owner@example.com", "OwnerPass123")).token();

        // 2. Import all 155 Chandigarh Excel items
        mockMvc.perform(post("/api/company/godown-daily/import-chandigarh-template")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.entriesSaved").value(155))
                .andExpect(jsonPath("$.goodStockWeightKg").value(198138.6))
                .andExpect(jsonPath("$.repairStockWeightKg").value(5378.6))
                .andExpect(jsonPath("$.totalStockMt").value(203.517));

        // 3. Verify 2026-12-27 closing stock rolls over automatically into 2026-12-28 opening stock
        String sheet28 = mockMvc.perform(get("/api/company/godown-daily?date=2026-12-28")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.runningMaterialIn").value(2400))
                .andExpect(jsonPath("$.totalStockMt").value(203.517))
                .andReturn().getResponse().getContentAsString();

        tools.jackson.databind.ObjectMapper mapper = new tools.jackson.databind.ObjectMapper();
        var node28 = mapper.readTree(sheet28);
        var firstItem = node28.path("sections").get(0).path("items").get(0);
        long propId = firstItem.path("inventoryItemId").asLong();
        int opening28 = firstItem.path("openingQty").asInt(); // PROP OUTER 2 MTR = 803
        double unitWt = firstItem.path("unitWeightKg").asDouble(); // 9.5
        assertThat(opening28).isEqualTo(803);

        // 4. Save Received=+20, Production=+10, Issued=30 on 2026-12-28 -> Closing = 803+20+10-30 = 803
        mockMvc.perform(put("/api/company/godown-daily")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("""
                                {
                                  "stockDate": "2026-12-28",
                                  "rows": [
                                    { "inventoryItemId": %d, "receivedQty": 20, "productionQty": 10, "issuedQty": 35 }
                                  ]
                                }
                                """, propId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sections[0].items[0].closingQty").value(opening28 + 20 + 10 - 35))
                .andExpect(jsonPath("$.sections[0].items[0].totalWeightKg").value((opening28 + 20 + 10 - 35) * unitWt));

        // 5. Verify 2026-12-29 opening automatically matches 2026-12-28 closing (798)
        mockMvc.perform(get("/api/company/godown-daily?date=2026-12-29")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sections[0].items[0].openingQty").value(798));

        // 6. Record Production (+12) on 2026-12-28 -> cascades forward to 2026-12-29 opening = 810
        String prodJson = mockMvc.perform(post("/api/company/production")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("""
                                { "inventoryItemId": %d, "productionDate": "2026-12-28", "quantity": 12, "batchNo": "BATCH-1", "notes": "Welding done" }
                                """, propId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.totalWeightKg").value(12 * unitWt))
                .andReturn().getResponse().getContentAsString();
        long prodId = mapper.readTree(prodJson).path("id").asLong();

        mockMvc.perform(get("/api/company/godown-daily?date=2026-12-29")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sections[0].items[0].openingQty").value(810));

        // 7. Create a RESTRICTED sub-user who can ONLY view godown stock & manage production (not parties, not staff users)
        mockMvc.perform(post("/api/company/staff-users")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "Yard Supervisor",
                                  "phone": "9876500099",
                                  "email": "yard-sub@example.com",
                                  "password": "SubUser123",
                                  "permissionRole": "RESTRICTED",
                                  "restrictedPermissionsJson": "[\\"INVENTORY_VIEW\\",\\"PRODUCTION_MANAGE\\"]",
                                  "active": true
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.hasLogin").value(true));

        String subToken = authService.login(new LoginRequest("yard-sub@example.com", "SubUser123")).token();

        // Sub-user shares owner's godown stock
        mockMvc.perform(get("/api/company/godown-daily?date=2026-12-28")
                        .header("Authorization", "Bearer " + subToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.itemCount").value(155));

        // Sub-user can delete production entry (PRODUCTION_MANAGE = true)
        mockMvc.perform(delete("/api/company/production/" + prodId)
                        .header("Authorization", "Bearer " + subToken))
                .andExpect(status().isOk());

        // Sub-user CANNOT manage parties (PARTIES_MANAGE = false)
        mockMvc.perform(post("/api/company/parties")
                        .header("Authorization", "Bearer " + subToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Blocked Party\"}"))
                .andExpect(status().isForbidden());

        // Sub-user CANNOT manage staff users (OWNER ONLY!)
        mockMvc.perform(get("/api/company/staff-users")
                        .header("Authorization", "Bearer " + subToken))
                .andExpect(status().isForbidden());

        // Even an ADMIN-level staff sub-user CANNOT manage staff users (OWNER ONLY!)
        mockMvc.perform(post("/api/company/staff-users")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "Manager Sub",
                                  "phone": "9876500088",
                                  "email": "mgr-sub@example.com",
                                  "password": "SubUser456",
                                  "permissionRole": "ADMIN",
                                  "active": true
                                }
                                """))
                .andExpect(status().isCreated());
        String mgrToken = authService.login(new LoginRequest("mgr-sub@example.com", "SubUser456")).token();
        mockMvc.perform(get("/api/company/staff-users")
                        .header("Authorization", "Bearer " + mgrToken))
                .andExpect(status().isForbidden());
    }
}
