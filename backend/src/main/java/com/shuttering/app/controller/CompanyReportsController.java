package com.shuttering.app.controller;

import com.shuttering.app.dto.Dtos.*;
import com.shuttering.app.entity.*;
import com.shuttering.app.exception.ApiException;
import com.shuttering.app.repository.*;
import com.shuttering.app.service.CloudinaryService;
import com.shuttering.app.service.TaskPermissionService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.*;

@RestController
@RequestMapping("/api/company")
@RequiredArgsConstructor
public class CompanyReportsController {

    private final ShutteringCompanyRepository companyRepository;
    private final SiteAccountRepository siteRepository;
    private final InventoryItemRepository inventoryRepository;
    private final ChallanRepository challanRepository;
    private final RentalInvoiceRepository invoiceRepository;
    private final SaleInvoiceRepository saleInvoiceRepository;
    private final OtherChargeRepository otherChargeRepository;
    private final PaymentRecordRepository paymentRecordRepository;
    private final StockTransactionRepository stockTxRepository;
    private final CompanySettingsRepository settingsRepository;
    private final StaffUserRepository staffUserRepository;
    private final PartyRepository partyRepository;
    private final ItemCategoryRepository itemCategoryRepository;
    private final VendorRepository vendorRepository;
    private final QuotationRepository quotationRepository;
    private final QuotationTableConfigRepository quotationTableConfigRepository;
    private final SiteAgreementRepository agreementRepository;
    private final AppUserRepository userRepository;
    private final DailyStockEntryRepository dailyStockEntryRepository;
    private final DailyStockMetaRepository dailyStockMetaRepository;
    private final ProductionRecordRepository productionRecordRepository;
    private final VendorChallanRepository vendorChallanRepository;
    private final MasterSheetEntryRepository masterSheetEntryRepository;
    private final PasswordEncoder passwordEncoder;
    private final CloudinaryService cloudinaryService;
    private final TaskPermissionService taskPermissionService;

    @Value("${app.gst.api-key:${GST_API_KEY:}}")
    private String envGstApiKey;

    @Value("${app.gst.api-provider:${GST_API_PROVIDER:APPYFLOW}}")
    private String envGstApiProvider;

    // --- Daily Register (Alt+D) ---

    @GetMapping("/reports/daily-register")
    public ResponseEntity<List<DailyRegisterEntryDto>> getDailyRegister(
            @AuthenticationPrincipal AppUser user,
            @RequestParam(required = false) LocalDate date) {
        taskPermissionService.requireTask(user, TaskPermissionService.REPORTS_VIEW);
        Long cid = requireCompany(user).getId();
        LocalDate target = date != null ? date : LocalDate.now();
        List<DailyRegisterEntryDto> entries = new ArrayList<>();

        for (Challan c : challanRepository.findByCompanyIdAndChallanDateOrderByCreatedAtDesc(cid, target)) {
            entries.add(new DailyRegisterEntryDto(
                    "CHALLAN (" + c.getType().name() + ")",
                    c.getChallanNumber(),
                    c.getSite().getPartyName() + " – " + c.getSite().getSiteName(),
                    c.getQuantity() + " x " + c.getInventoryItem().getItemName(),
                    c.getTransportCharge().add(c.getDamagedCharge()),
                    c.getChallanDate().toString()
            ));
        }

        for (PaymentRecord p : paymentRecordRepository.findByCompanyIdAndPaymentDateOrderByCreatedAtDesc(cid, target)) {
            entries.add(new DailyRegisterEntryDto(
                    "PAYMENT (" + p.getPaymentMode() + ")",
                    p.getReceiptNumber(),
                    p.getSite().getPartyName() + " – " + p.getSite().getSiteName(),
                    "Paid ₹" + p.getAmount() + " | TDS ₹" + p.getTdsAmount(),
                    p.getAmount(),
                    p.getPaymentDate().toString()
            ));
        }

        for (OtherCharge o : otherChargeRepository.findByCompanyIdAndChargeDateOrderByCreatedAtDesc(cid, target)) {
            entries.add(new DailyRegisterEntryDto(
                    "CHARGE (" + o.getChargeType() + ")",
                    "CHG-" + o.getId(),
                    o.getSite().getPartyName() + " – " + o.getSite().getSiteName(),
                    o.getDescription(),
                    o.getTotalAmount(),
                    o.getChargeDate().toString()
            ));
        }

        for (StockTransaction t : stockTxRepository.findByCompanyIdAndTransactionDateOrderByCreatedAtDesc(cid, target)) {
            entries.add(new DailyRegisterEntryDto(
                    "STOCK (" + t.getType() + ")",
                    t.getBillNo().isBlank() ? "STK-" + t.getId() : t.getBillNo(),
                    t.getInventoryItem().getItemName(),
                    t.getQuantity() + " pcs",
                    t.getTotalAmount(),
                    t.getTransactionDate().toString()
            ));
        }

        for (SaleInvoice s : saleInvoiceRepository.findByCompanyIdAndSaleDateOrderByCreatedAtDesc(cid, target)) {
            entries.add(new DailyRegisterEntryDto(
                    "SALE INVOICE",
                    s.getInvoiceNumber(),
                    s.getPartyName(),
                    s.getQuantity() + " x " + s.getItemName(),
                    s.getTotalAmount(),
                    s.getSaleDate().toString()
            ));
        }

        for (RentalInvoice inv : invoiceRepository.findByCompanyIdOrderByCreatedAtDesc(cid)) {
            if (inv.getBillingTo().equals(target) || LocalDate.ofInstant(inv.getCreatedAt(), java.time.ZoneId.systemDefault()).equals(target)) {
                entries.add(new DailyRegisterEntryDto(
                        "RENTAL INVOICE",
                        inv.getInvoiceNumber(),
                        inv.getSite().getPartyName() + " – " + inv.getSite().getSiteName(),
                        inv.getBillingFrom() + " to " + inv.getBillingTo(),
                        inv.getTotalAmount(),
                        target.toString()
                ));
            }
        }

        return ResponseEntity.ok(entries);
    }

    // --- Party-Wise Pending Items ---

    @GetMapping("/reports/party-wise-pending")
    public ResponseEntity<List<PartyPendingSummaryDto>> getPartyWisePending(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.SITES_VIEW);
        Long cid = requireCompany(user).getId();
        List<SiteAccount> sites = siteRepository.findByCompanyIdOrderByUpdatedAtDesc(cid);
        List<Challan> challans = challanRepository.findByCompanyIdOrderByCreatedAtDesc(cid);

        Map<String, List<SiteAccount>> sitesByParty = new LinkedHashMap<>();
        for (SiteAccount s : sites) {
            sitesByParty.computeIfAbsent(s.getPartyName(), k -> new ArrayList<>()).add(s);
        }

        List<PartyPendingSummaryDto> result = new ArrayList<>();
        for (var entry : sitesByParty.entrySet()) {
            String partyName = entry.getKey();
            List<SiteAccount> partySites = entry.getValue();
            List<SitePendingItemDto> itemRows = new ArrayList<>();
            int partyQty = 0;
            double partyWeight = 0.0;

            for (SiteAccount s : partySites) {
                Map<String, Integer> qtyMap = new LinkedHashMap<>();
                Map<String, Double> wtMap = new HashMap<>();
                for (Challan c : challans) {
                    if (!c.getSite().getId().equals(s.getId())) continue;
                    int sign = switch (c.getType()) {
                        case ISSUE, TRANSFER_IN -> 1;
                        case RECEIVE, RECEIVE_EXCESS, LOST, TRANSFER_OUT -> -1;
                    };
                    String itemName = c.getInventoryItem().getItemName();
                    qtyMap.merge(itemName, sign * c.getQuantity(), Integer::sum);
                    wtMap.putIfAbsent(itemName, c.getInventoryItem().getUnitWeightKg());
                }
                for (var itemEntry : qtyMap.entrySet()) {
                    int qty = Math.max(0, itemEntry.getValue());
                    if (qty > 0) {
                        double wt = Math.round(qty * wtMap.getOrDefault(itemEntry.getKey(), 0.0) * 100.0) / 100.0;
                        itemRows.add(new SitePendingItemDto(s.getId(), s.getSiteName(), itemEntry.getKey(), qty, wt));
                        partyQty += qty;
                        partyWeight += wt;
                    }
                }
            }

            result.add(new PartyPendingSummaryDto(
                    partyName,
                    partySites.size(),
                    partyQty,
                    Math.round(partyWeight * 100.0) / 100.0,
                    itemRows
            ));
        }

        return ResponseEntity.ok(result);
    }

    @GetMapping("/reports/sites-stock-summary")
    public ResponseEntity<List<SiteStockSummaryRowDto>> getSitesStockSummary(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.SITES_VIEW);
        Long cid = requireCompany(user).getId();
        List<SiteAccount> sites = siteRepository.findByCompanyIdOrderByUpdatedAtDesc(cid);
        List<Challan> challans = challanRepository.findByCompanyIdOrderByCreatedAtDesc(cid);

        List<SiteStockSummaryRowDto> rows = new ArrayList<>();
        for (SiteAccount s : sites) {
            Map<Long, int[]> counts = new LinkedHashMap<>(); // [issued, received, lost]
            Map<Long, InventoryItem> itemMap = new HashMap<>();
            for (Challan c : challans) {
                if (!c.getSite().getId().equals(s.getId())) continue;
                InventoryItem inv = c.getInventoryItem();
                itemMap.putIfAbsent(inv.getId(), inv);
                int[] arr = counts.computeIfAbsent(inv.getId(), k -> new int[3]);
                switch (c.getType()) {
                    case ISSUE, TRANSFER_IN -> arr[0] += c.getQuantity();
                    case RECEIVE, RECEIVE_EXCESS, TRANSFER_OUT -> arr[1] += c.getQuantity();
                    case LOST -> arr[2] += c.getQuantity();
                }
            }
            for (var entry : counts.entrySet()) {
                InventoryItem inv = itemMap.get(entry.getKey());
                int issued = entry.getValue()[0];
                int received = entry.getValue()[1];
                int lost = entry.getValue()[2];
                int balance = Math.max(0, issued - received - lost);
                if (issued > 0 || received > 0 || lost > 0 || balance > 0) {
                    double wt = Math.round(balance * inv.getUnitWeightKg() * 100.0) / 100.0;
                    BigDecimal val = inv.getUnitValue().multiply(BigDecimal.valueOf(balance)).setScale(2, RoundingMode.HALF_UP);
                    rows.add(new SiteStockSummaryRowDto(
                            s.getId(), s.getSiteNumber(), s.getSiteName(), s.getPartyName(),
                            inv.getItemName() != null ? inv.getItemName().toUpperCase(java.util.Locale.ROOT) : "", issued, received, lost, balance, wt, val
                    ));
                }
            }
        }
        return ResponseEntity.ok(rows);
    }

    // --- Party-Wise Ledger ---

    @GetMapping("/reports/party-wise-ledger")
    public ResponseEntity<List<PartyLedgerDto>> getPartyWiseLedger(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.PAYMENTS_VIEW);
        Long cid = requireCompany(user).getId();
        List<SiteAccount> sites = siteRepository.findByCompanyIdOrderByUpdatedAtDesc(cid);
        List<RentalInvoice> invoices = invoiceRepository.findByCompanyIdOrderByCreatedAtDesc(cid);
        List<OtherCharge> charges = otherChargeRepository.findByCompanyIdOrderByCreatedAtDesc(cid);
        List<PaymentRecord> payments = paymentRecordRepository.findByCompanyIdOrderByCreatedAtDesc(cid);

        Map<String, List<SiteAccount>> byParty = new LinkedHashMap<>();
        for (SiteAccount s : sites) {
            byParty.computeIfAbsent(s.getPartyName(), k -> new ArrayList<>()).add(s);
        }

        List<PartyLedgerDto> ledgers = new ArrayList<>();
        for (var entry : byParty.entrySet()) {
            String party = entry.getKey();
            Set<Long> siteIds = new HashSet<>();
            for (SiteAccount s : entry.getValue()) siteIds.add(s.getId());

            BigDecimal billed = invoices.stream()
                    .filter(i -> siteIds.contains(i.getSite().getId()))
                    .map(RentalInvoice::getTotalAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            BigDecimal other = charges.stream()
                    .filter(c -> siteIds.contains(c.getSite().getId()))
                    .map(OtherCharge::getTotalAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            BigDecimal paid = payments.stream()
                    .filter(p -> siteIds.contains(p.getSite().getId()))
                    .map(PaymentRecord::getAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            BigDecimal tds = payments.stream()
                    .filter(p -> siteIds.contains(p.getSite().getId()))
                    .map(PaymentRecord::getTdsAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            BigDecimal netDue = billed.add(other).subtract(paid).subtract(tds).max(BigDecimal.ZERO);
            ledgers.add(new PartyLedgerDto(party, siteIds.size(), billed, other, paid, tds, netDue));
        }

        return ResponseEntity.ok(ledgers);
    }

    // --- Month-Wise Billing, Bills/Payment & Estimated Rent Chart ---

    @GetMapping("/reports/monthly-billing")
    public ResponseEntity<List<MonthlyBillingDto>> getMonthlyBilling(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.REPORTS_VIEW);
        Long cid = requireCompany(user).getId();
        List<RentalInvoice> invoices = invoiceRepository.findByCompanyIdOrderByCreatedAtDesc(cid);
        List<PaymentRecord> payments = paymentRecordRepository.findByCompanyIdOrderByCreatedAtDesc(cid);

        // Compute current daily rent across active sites
        BigDecimal currentDailyRent = BigDecimal.ZERO;
        List<Challan> allChallans = challanRepository.findByCompanyIdOrderByCreatedAtDesc(cid);
        Map<String, Integer> activeSiteItemQty = new HashMap<>();
        Map<Long, BigDecimal> itemRate = new HashMap<>();
        for (Challan c : allChallans) {
            if (c.getSite().getStatus() != SiteStatus.CURRENT) continue;
            int sign = switch (c.getType()) {
                case ISSUE, TRANSFER_IN -> 1;
                case RECEIVE, RECEIVE_EXCESS, LOST, TRANSFER_OUT -> -1;
            };
            String key = c.getSite().getId() + ":" + c.getInventoryItem().getId();
            activeSiteItemQty.merge(key, sign * c.getQuantity(), Integer::sum);
            itemRate.putIfAbsent(c.getInventoryItem().getId(), c.getRatePerDay());
        }
        for (var e : activeSiteItemQty.entrySet()) {
            int qty = Math.max(0, e.getValue());
            Long itemId = Long.parseLong(e.getKey().split(":")[1]);
            currentDailyRent = currentDailyRent.add(itemRate.getOrDefault(itemId, BigDecimal.ZERO).multiply(BigDecimal.valueOf(qty)));
        }
        BigDecimal estMonthlyRent = currentDailyRent.multiply(BigDecimal.valueOf(30)).setScale(2, RoundingMode.HALF_UP);

        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("MMM yyyy");
        List<MonthlyBillingDto> out = new ArrayList<>();
        YearMonth now = YearMonth.now();
        for (int i = 5; i >= 0; i--) {
            YearMonth ym = now.minusMonths(i);
            BigDecimal billed = invoices.stream()
                    .filter(inv -> YearMonth.from(inv.getBillingTo()).equals(ym))
                    .map(RentalInvoice::getTotalAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal collected = payments.stream()
                    .filter(p -> YearMonth.from(p.getPaymentDate()).equals(ym))
                    .map(PaymentRecord::getAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal est = i == 0 ? estMonthlyRent : billed.max(estMonthlyRent.multiply(new BigDecimal("0.8")));
            out.add(new MonthlyBillingDto(ym.format(fmt), billed, collected, est.setScale(2, RoundingMode.HALF_UP)));
        }
        return ResponseEntity.ok(out);
    }

    @GetMapping("/reports/ledger-summary")
    public ResponseEntity<List<SiteLedgerSummaryRowDto>> getLedgerSummary(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.PAYMENTS_VIEW);
        Long cid = requireCompany(user).getId();
        List<SiteAccount> sites = siteRepository.findByCompanyIdOrderByUpdatedAtDesc(cid);
        List<RentalInvoice> invoices = invoiceRepository.findByCompanyIdOrderByCreatedAtDesc(cid);
        List<OtherCharge> charges = otherChargeRepository.findByCompanyIdOrderByCreatedAtDesc(cid);
        List<PaymentRecord> payments = paymentRecordRepository.findByCompanyIdOrderByCreatedAtDesc(cid);

        List<SiteLedgerSummaryRowDto> out = new ArrayList<>();
        for (SiteAccount s : sites) {
            BigDecimal invSum = invoices.stream()
                    .filter(i -> i.getSite().getId().equals(s.getId()))
                    .map(RentalInvoice::getTotalAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal chgSum = charges.stream()
                    .filter(c -> c.getSite().getId().equals(s.getId())
                            && !"Security Deposit".equalsIgnoreCase(c.getChargeType())
                            && !"Security Refund".equalsIgnoreCase(c.getChargeType()))
                    .map(OtherCharge::getTotalAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal paySum = payments.stream()
                    .filter(p -> p.getSite().getId().equals(s.getId()) && !"Refunded".equalsIgnoreCase(p.getPaymentType()))
                    .map(p -> p.getAmount().add(p.getTdsAmount()))
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            out.add(new SiteLedgerSummaryRowDto(
                    s.getId(), s.getSiteNumber(), s.getSiteName(), s.getPartyName(),
                    invSum.add(chgSum).setScale(2, RoundingMode.HALF_UP),
                    paySum.setScale(2, RoundingMode.HALF_UP),
                    s.getBalanceDue()
            ));
        }
        return ResponseEntity.ok(out);
    }

    @GetMapping("/reports/billing-summary")
    public ResponseEntity<List<BillingSummaryRowDto>> getBillingSummary(
            @AuthenticationPrincipal AppUser user,
            @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to) {
        taskPermissionService.requireTask(user, TaskPermissionService.REPORTS_VIEW);
        Long cid = requireCompany(user).getId();
        LocalDate start = from != null ? from : LocalDate.now().minusMonths(6);
        LocalDate end = to != null ? to : LocalDate.now();
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("MMM yyyy");

        Map<String, BillingSummaryRowDto> grouped = new LinkedHashMap<>();
        for (RentalInvoice inv : invoiceRepository.findByCompanyIdOrderByCreatedAtDesc(cid)) {
            LocalDate d = inv.getBillingTo();
            if (d.isBefore(start) || d.isAfter(end)) continue;
            SiteAccount s = inv.getSite();
            String m = YearMonth.from(d).format(fmt);
            String key = s.getId() + "::" + m;
            BillingSummaryRowDto existing = grouped.get(key);
            if (existing == null) {
                grouped.put(key, new BillingSummaryRowDto(s.getId(), s.getSiteNumber(), s.getPartyName(), s.getSiteName(), m, inv.getTotalAmount()));
            } else {
                grouped.put(key, new BillingSummaryRowDto(
                        s.getId(), s.getSiteNumber(), s.getPartyName(), s.getSiteName(), m,
                        existing.billing().add(inv.getTotalAmount())
                ));
            }
        }
        return ResponseEntity.ok(new ArrayList<>(grouped.values()));
    }

    @GetMapping("/reports/bills-payment-chart")
    public ResponseEntity<BillsPaymentChartDto> getBillsPaymentChart(
            @AuthenticationPrincipal AppUser user,
            @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to) {
        taskPermissionService.requireTask(user, TaskPermissionService.REPORTS_VIEW);
        Long cid = requireCompany(user).getId();
        LocalDate start = from != null ? from : LocalDate.of(LocalDate.now().getMonthValue() >= 4 ? LocalDate.now().getYear() : LocalDate.now().getYear() - 1, 4, 1);
        LocalDate end = to != null ? to : LocalDate.now();

        List<RentalInvoice> invoices = invoiceRepository.findByCompanyIdOrderByCreatedAtDesc(cid);
        List<PaymentRecord> payments = paymentRecordRepository.findByCompanyIdOrderByCreatedAtDesc(cid);

        BigDecimal invoicesSum = BigDecimal.ZERO;
        BigDecimal paymentSum = BigDecimal.ZERO;
        BigDecimal totalDiscount = BigDecimal.ZERO;

        List<BillsPaymentMonthDto> months = new ArrayList<>();
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("MMM yy", Locale.ENGLISH);
        YearMonth ym = YearMonth.from(start);
        YearMonth ymEnd = YearMonth.from(end);
        while (!ym.isAfter(ymEnd)) {
            YearMonth cur = ym;
            BigDecimal mInv = invoices.stream()
                    .filter(inv -> !inv.getBillingTo().isBefore(start) && !inv.getBillingTo().isAfter(end) && YearMonth.from(inv.getBillingTo()).equals(cur))
                    .map(RentalInvoice::getTotalAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal mDisc = invoices.stream()
                    .filter(inv -> !inv.getBillingTo().isBefore(start) && !inv.getBillingTo().isAfter(end) && YearMonth.from(inv.getBillingTo()).equals(cur))
                    .map(inv -> inv.getDiscountAmount() != null ? inv.getDiscountAmount() : BigDecimal.ZERO)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal mPay = payments.stream()
                    .filter(p -> !p.getPaymentDate().isBefore(start) && !p.getPaymentDate().isAfter(end)
                            && YearMonth.from(p.getPaymentDate()).equals(cur) && !"Refunded".equalsIgnoreCase(p.getPaymentType()))
                    .map(p -> p.getAmount().add(p.getTdsAmount()))
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            invoicesSum = invoicesSum.add(mInv);
            paymentSum = paymentSum.add(mPay);
            totalDiscount = totalDiscount.add(mDisc);
            months.add(new BillsPaymentMonthDto(cur.format(fmt).toUpperCase(), mInv, mDisc, mPay));
            ym = ym.plusMonths(1);
        }

        return ResponseEntity.ok(new BillsPaymentChartDto(
                invoicesSum.setScale(2, RoundingMode.HALF_UP),
                paymentSum.setScale(2, RoundingMode.HALF_UP),
                invoicesSum.subtract(paymentSum).setScale(2, RoundingMode.HALF_UP),
                totalDiscount.setScale(2, RoundingMode.HALF_UP),
                months
        ));
    }

    @GetMapping("/reports/estimated-rent-chart")
    public ResponseEntity<EstimatedRentChartDto> getEstimatedRentChart(
            @AuthenticationPrincipal AppUser user,
            @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to) {
        taskPermissionService.requireTask(user, TaskPermissionService.REPORTS_VIEW);
        Long cid = requireCompany(user).getId();
        LocalDate start = from != null ? from : LocalDate.now().minusMonths(6).withDayOfMonth(1);
        LocalDate end = to != null ? to : LocalDate.now();

        List<RentalInvoice> invoices = invoiceRepository.findByCompanyIdOrderByCreatedAtDesc(cid);
        List<OtherCharge> charges = otherChargeRepository.findByCompanyIdOrderByCreatedAtDesc(cid);
        List<Challan> challans = challanRepository.findByCompanyIdOrderByCreatedAtDesc(cid);
        List<PaymentRecord> payments = paymentRecordRepository.findByCompanyIdOrderByCreatedAtDesc(cid);

        BigDecimal totalRent = BigDecimal.ZERO;
        BigDecimal totalConsumable = BigDecimal.ZERO;
        BigDecimal totalLost = BigDecimal.ZERO;
        BigDecimal paymentReceived = BigDecimal.ZERO;

        List<EstimatedRentMonthDto> months = new ArrayList<>();
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("MMM yy", Locale.ENGLISH);
        YearMonth ym = YearMonth.from(start);
        YearMonth ymEnd = YearMonth.from(end);
        while (!ym.isAfter(ymEnd)) {
            YearMonth cur = ym;
            BigDecimal mRent = invoices.stream()
                    .filter(inv -> !inv.getBillingTo().isBefore(start) && !inv.getBillingTo().isAfter(end) && YearMonth.from(inv.getBillingTo()).equals(cur))
                    .map(RentalInvoice::getTotalAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal mDisc = invoices.stream()
                    .filter(inv -> !inv.getBillingTo().isBefore(start) && !inv.getBillingTo().isAfter(end) && YearMonth.from(inv.getBillingTo()).equals(cur))
                    .map(inv -> inv.getDiscountAmount() != null ? inv.getDiscountAmount() : BigDecimal.ZERO)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal mCons = charges.stream()
                    .filter(c -> !c.getChargeDate().isBefore(start) && !c.getChargeDate().isAfter(end)
                            && YearMonth.from(c.getChargeDate()).equals(cur) && !"Material Loss".equalsIgnoreCase(c.getChargeType()))
                    .map(OtherCharge::getTotalAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal mLostChg = charges.stream()
                    .filter(c -> !c.getChargeDate().isBefore(start) && !c.getChargeDate().isAfter(end)
                            && YearMonth.from(c.getChargeDate()).equals(cur) && "Material Loss".equalsIgnoreCase(c.getChargeType()))
                    .map(OtherCharge::getTotalAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal mLostChl = challans.stream()
                    .filter(c -> c.getType() == ChallanType.LOST && !c.getChallanDate().isBefore(start) && !c.getChallanDate().isAfter(end)
                            && YearMonth.from(c.getChallanDate()).equals(cur))
                    .map(Challan::getDamagedCharge)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal mLost = mLostChg.add(mLostChl);
            BigDecimal mPay = payments.stream()
                    .filter(p -> !p.getPaymentDate().isBefore(start) && !p.getPaymentDate().isAfter(end)
                            && YearMonth.from(p.getPaymentDate()).equals(cur) && !"Refunded".equalsIgnoreCase(p.getPaymentType()))
                    .map(p -> p.getAmount().add(p.getTdsAmount()))
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            totalRent = totalRent.add(mRent);
            totalConsumable = totalConsumable.add(mCons);
            totalLost = totalLost.add(mLost);
            paymentReceived = paymentReceived.add(mPay);
            months.add(new EstimatedRentMonthDto(cur.format(fmt).toUpperCase(), mRent, mCons, mDisc, mLost, mPay));
            ym = ym.plusMonths(1);
        }

        BigDecimal totalAll = totalRent.add(totalConsumable).add(totalLost);
        return ResponseEntity.ok(new EstimatedRentChartDto(
                totalRent.setScale(2, RoundingMode.HALF_UP),
                totalConsumable.setScale(2, RoundingMode.HALF_UP),
                totalLost.setScale(2, RoundingMode.HALF_UP),
                totalAll.setScale(2, RoundingMode.HALF_UP),
                paymentReceived.setScale(2, RoundingMode.HALF_UP),
                totalAll.subtract(paymentReceived).setScale(2, RoundingMode.HALF_UP),
                months
        ));
    }

    // --- GST Filing Reports (GSTR-1 & GSTR-3B) ---

    @GetMapping("/reports/gstr1")
    public ResponseEntity<List<GstReportRowDto>> getGstr1(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.GST_REPORTS);
        ShutteringCompany company = requireCompany(user);
        CompanySettings settings = getOrInitSettings(company);
        List<GstReportRowDto> rows = new ArrayList<>();

        for (RentalInvoice inv : invoiceRepository.findByCompanyIdOrderByCreatedAtDesc(company.getId())) {
            if (inv.getGstPercent().compareTo(BigDecimal.ZERO) <= 0) continue;
            BigDecimal halfTax = inv.getTotalAmount().subtract(inv.getBaseAmount()).divide(BigDecimal.valueOf(2), 2, RoundingMode.HALF_UP);
            rows.add(new GstReportRowDto(
                    inv.getInvoiceNumber(),
                    inv.getSite().getPartyName(),
                    inv.getSite().getGstin(),
                    settings.getSacCode(),
                    inv.getBillingTo(),
                    inv.getBaseAmount(),
                    inv.getGstPercent(),
                    halfTax,
                    halfTax,
                    inv.getTotalAmount()
            ));
        }

        for (SaleInvoice s : saleInvoiceRepository.findByCompanyIdOrderByCreatedAtDesc(company.getId())) {
            if (s.getGstPercent().compareTo(BigDecimal.ZERO) <= 0) continue;
            BigDecimal taxable = s.getUnitPrice().multiply(BigDecimal.valueOf(s.getQuantity())).setScale(2, RoundingMode.HALF_UP);
            BigDecimal halfTax = s.getTotalAmount().subtract(taxable).divide(BigDecimal.valueOf(2), 2, RoundingMode.HALF_UP);
            rows.add(new GstReportRowDto(
                    s.getInvoiceNumber(),
                    s.getPartyName(),
                    s.getCustomerGstin(),
                    settings.getHsnCode(),
                    s.getSaleDate(),
                    taxable,
                    s.getGstPercent(),
                    halfTax,
                    halfTax,
                    s.getTotalAmount()
            ));
        }

        return ResponseEntity.ok(rows);
    }

    @GetMapping("/reports/gstr3b")
    public ResponseEntity<Gstr3bSummaryDto> getGstr3b(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.GST_REPORTS);
        List<GstReportRowDto> rows = getGstr1(user).getBody();
        if (rows == null) rows = List.of();
        BigDecimal taxable = rows.stream().map(GstReportRowDto::taxableValue).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal cgst = rows.stream().map(GstReportRowDto::cgst).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal sgst = rows.stream().map(GstReportRowDto::sgst).reduce(BigDecimal.ZERO, BigDecimal::add);
        return ResponseEntity.ok(new Gstr3bSummaryDto(taxable, cgst, sgst, cgst.add(sgst), rows.size()));
    }

    // --- Settings (Business Profile Alt+P, Invoice & Challan Settings, Software Settings Alt+S) ---

    @GetMapping("/settings")
    public ResponseEntity<CompanySettingsDto> getSettings(@AuthenticationPrincipal AppUser user) {
        CompanySettings s = getOrInitSettings(requireCompany(user));
        return ResponseEntity.ok(toSettingsDto(s));
    }

    @PutMapping("/settings")
    @Transactional
    public ResponseEntity<CompanySettingsDto> updateSettings(
            @AuthenticationPrincipal AppUser user,
            @RequestBody CompanySettingsDto req) {
        taskPermissionService.requireTask(user, TaskPermissionService.SETTINGS_MANAGE);
        CompanySettings s = getOrInitSettings(requireCompany(user));
        if (req.logoDataUrl() != null) s.setLogoDataUrl(req.logoDataUrl());
        if (req.signatureDataUrl() != null) s.setSignatureDataUrl(req.signatureDataUrl());
        if (req.addSignatureOnPdf() != null) s.setAddSignatureOnPdf(req.addSignatureOnPdf());
        if (req.orgRegNo() != null) s.setOrgRegNo(req.orgRegNo().trim());
        if (req.officeAddress1() != null) s.setOfficeAddress1(req.officeAddress1().trim());
        if (req.officeAddress2() != null) s.setOfficeAddress2(req.officeAddress2().trim());
        if (req.officePlace() != null) s.setOfficePlace(req.officePlace().trim());
        if (req.officePincode() != null) s.setOfficePincode(req.officePincode().trim());
        if (req.officeState() != null) s.setOfficeState(req.officeState().trim());
        if (req.godownAddress1() != null) s.setGodownAddress1(req.godownAddress1().trim());
        if (req.godownAddress2() != null) s.setGodownAddress2(req.godownAddress2().trim());
        if (req.godownPlace() != null) s.setGodownPlace(req.godownPlace().trim());
        if (req.godownPincode() != null) s.setGodownPincode(req.godownPincode().trim());
        if (req.godownState() != null) s.setGodownState(req.godownState().trim());

        if (req.hsnCode() != null) s.setHsnCode(req.hsnCode().trim());
        if (req.sacCode() != null) s.setSacCode(req.sacCode().trim());
        if (req.applySacOnRental() != null) s.setApplySacOnRental(req.applySacOnRental());
        if (req.panNumber() != null) s.setPanNumber(req.panNumber().trim().toUpperCase());
        if (req.ewayUsername() != null) s.setEwayUsername(req.ewayUsername().trim());
        if (req.ewayPassword() != null) s.setEwayPassword(req.ewayPassword());
        if (req.einvoiceUsername() != null) s.setEinvoiceUsername(req.einvoiceUsername().trim());
        if (req.einvoicePassword() != null) s.setEinvoicePassword(req.einvoicePassword());
        if (req.gmailEmail() != null) s.setGmailEmail(req.gmailEmail().trim());
        if (req.gmailAppPassword() != null) s.setGmailAppPassword(req.gmailAppPassword());

        if (req.challanPrefix() != null) s.setChallanPrefix(req.challanPrefix().trim());
        if (req.receivingPrefix() != null) s.setReceivingPrefix(req.receivingPrefix().trim());
        if (req.challanDigits() != null) s.setChallanDigits(req.challanDigits());
        if (req.challanFormat() != null) s.setChallanFormat(req.challanFormat().trim());
        if (req.challanTerms() != null) s.setChallanTerms(req.challanTerms());
        if (req.agreementTerms() != null) s.setAgreementTerms(req.agreementTerms());
        if (req.ironRatePerKg() != null) s.setIronRatePerKg(req.ironRatePerKg());
        if (req.quotationTerms() != null) s.setQuotationTerms(req.quotationTerms());
        if (req.pdfFont() != null) s.setPdfFont(req.pdfFont().trim());
        if (req.pdfFontSize() != null) s.setPdfFontSize(req.pdfFontSize().trim());

        if (req.invoicePrefix() != null) s.setInvoicePrefix(req.invoicePrefix().trim());
        if (req.invoiceDigits() != null) s.setInvoiceDigits(req.invoiceDigits());
        if (req.sgstRate() != null) s.setSgstRate(req.sgstRate());
        if (req.cgstRate() != null) s.setCgstRate(req.cgstRate());
        if (req.defaultGstPercent() != null) s.setDefaultGstPercent(req.defaultGstPercent());
        if (req.bankName() != null) s.setBankName(req.bankName().trim());
        if (req.accountNumber() != null) s.setAccountNumber(req.accountNumber().trim());
        if (req.ifscCode() != null) s.setIfscCode(req.ifscCode().trim().toUpperCase());
        if (req.bankDetailsGst() != null) s.setBankDetailsGst(req.bankDetailsGst());
        if (req.bankDetailsNonGst() != null) s.setBankDetailsNonGst(req.bankDetailsNonGst());
        if (req.upiId() != null) s.setUpiId(req.upiId().trim());
        if (req.upiIdNonGst() != null) s.setUpiIdNonGst(req.upiIdNonGst().trim());
        if (req.invoiceTitle() != null) s.setInvoiceTitle(req.invoiceTitle());
        if (req.invoiceTerms() != null) s.setInvoiceTerms(req.invoiceTerms());
        if (req.saleInvoicePrefix() != null) s.setSaleInvoicePrefix(req.saleInvoicePrefix().trim());
        if (req.saleInvoiceDigits() != null) s.setSaleInvoiceDigits(req.saleInvoiceDigits());
        if (req.saleInvoiceTerms() != null) s.setSaleInvoiceTerms(req.saleInvoiceTerms());

        if (req.enableGst() != null) s.setEnableGst(req.enableGst());
        if (req.enableEwayBill() != null) s.setEnableEwayBill(req.enableEwayBill());
        if (req.enableSiteTransfer() != null) s.setEnableSiteTransfer(req.enableSiteTransfer());
        if (req.enableExcessQty() != null) s.setEnableExcessQty(req.enableExcessQty());
        if (req.enableLossCharges() != null) s.setEnableLossCharges(req.enableLossCharges());
        if (req.enableRecurringBills() != null) s.setEnableRecurringBills(req.enableRecurringBills());
        if (req.enableNewBillFormat() != null) s.setEnableNewBillFormat(req.enableNewBillFormat());
        if (req.enableMixBilling() != null) s.setEnableMixBilling(req.enableMixBilling());
        if (req.enableThermalPrinter() != null) s.setEnableThermalPrinter(req.enableThermalPrinter());
        if (req.enableOneDayDiscount() != null) s.setEnableOneDayDiscount(req.enableOneDayDiscount());
        if (req.enableOtherStore() != null) s.setEnableOtherStore(req.enableOtherStore());
        if (req.enableMinimumDays() != null) s.setEnableMinimumDays(req.enableMinimumDays());
        if (req.enable30DaysMonth() != null) s.setEnable30DaysMonth(req.enable30DaysMonth());
        if (req.enableCompletedMonthlyCycles() != null) s.setEnableCompletedMonthlyCycles(req.enableCompletedMonthlyCycles());
        if (req.enableAdvanceInvoicing() != null) s.setEnableAdvanceInvoicing(req.enableAdvanceInvoicing());
        if (req.pdfLanguage() != null) s.setPdfLanguage(req.pdfLanguage().trim());
        if (req.backupEmail() != null) s.setBackupEmail(req.backupEmail().trim());
        if (req.financialYear() != null) s.setFinancialYear(req.financialYear().trim());
        if (req.gstApiProvider() != null) s.setGstApiProvider(req.gstApiProvider().trim().toUpperCase());
        if (req.gstApiUrl() != null) s.setGstApiUrl(req.gstApiUrl().trim());
        if (Boolean.TRUE.equals(req.clearGstApiKey())) {
            s.setGstApiKey("");
        } else if (req.gstApiKey() != null && !req.gstApiKey().isBlank()) {
            s.setGstApiKey(req.gstApiKey().trim());
        }

        return ResponseEntity.ok(toSettingsDto(settingsRepository.save(s)));
    }

    @PostMapping(value = "/settings/media", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Transactional
    public ResponseEntity<CompanySettingsDto> uploadSettingsMedia(
            @AuthenticationPrincipal AppUser user,
            @RequestParam("field") String field,
            @RequestParam("file") MultipartFile file) {
        taskPermissionService.requireTask(user, TaskPermissionService.SETTINGS_MANAGE);
        ShutteringCompany company = requireCompany(user);
        CompanySettings s = getOrInitSettings(company);
        String key = field != null ? field.trim().toLowerCase() : "";
        if (!"logo".equals(key) && !"signature".equals(key)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Field must be 'logo' or 'signature'.");
        }
        String previousPublicId = "logo".equals(key) ? s.getLogoPublicId() : s.getSignaturePublicId();
        CloudinaryService.CloudinaryUploadResult uploaded = cloudinaryService.uploadImage(
                file, "skywinn/companies/" + company.getId());
        if ("logo".equals(key)) {
            s.setLogoDataUrl(uploaded.secureUrl());
            s.setLogoPublicId(uploaded.publicId());
        } else {
            s.setSignatureDataUrl(uploaded.secureUrl());
            s.setSignaturePublicId(uploaded.publicId());
        }
        s = settingsRepository.save(s);
        if (previousPublicId != null && !previousPublicId.isBlank()
                && !previousPublicId.equals(uploaded.publicId())) {
            cloudinaryService.deleteImage(previousPublicId);
        }
        return ResponseEntity.ok(toSettingsDto(s));
    }

    @DeleteMapping("/settings/media")
    @Transactional
    public ResponseEntity<CompanySettingsDto> removeSettingsMedia(
            @AuthenticationPrincipal AppUser user,
            @RequestParam("field") String field) {
        taskPermissionService.requireTask(user, TaskPermissionService.SETTINGS_MANAGE);
        CompanySettings s = getOrInitSettings(requireCompany(user));
        String key = field != null ? field.trim().toLowerCase() : "";
        if ("logo".equals(key)) {
            cloudinaryService.deleteImage(s.getLogoPublicId());
            s.setLogoDataUrl("");
            s.setLogoPublicId("");
        } else if ("signature".equals(key)) {
            cloudinaryService.deleteImage(s.getSignaturePublicId());
            s.setSignatureDataUrl("");
            s.setSignaturePublicId("");
        } else {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Field must be 'logo' or 'signature'.");
        }
        return ResponseEntity.ok(toSettingsDto(settingsRepository.save(s)));
    }

    // --- Staff Users Management (OWNER ONLY) ---

    @GetMapping("/staff-users")
    public ResponseEntity<List<StaffUserDto>> listStaffUsers(@AuthenticationPrincipal AppUser user) {
        requireOwner(user);
        taskPermissionService.requireTask(user, TaskPermissionService.USERS_MANAGE);
        Long cid = requireCompany(user).getId();
        return ResponseEntity.ok(staffUserRepository.findByCompanyIdOrderByCreatedAtDesc(cid).stream().map(this::toStaffDto).toList());
    }

    @PostMapping("/staff-users")
    @Transactional
    public ResponseEntity<StaffUserDto> createStaffUser(@AuthenticationPrincipal AppUser user, @RequestBody StaffUserRequest req) {
        requireOwner(user);
        taskPermissionService.requireTask(user, TaskPermissionService.USERS_MANAGE);
        ShutteringCompany company = requireCompany(user);
        if (req == null || req.fullName() == null || req.fullName().isBlank() || req.phone() == null || req.phone().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Staff name and phone are required.");
        }
        String email = req.email() != null ? req.email().trim().toLowerCase() : "";
        String password = req.password() != null ? req.password() : "";
        if (!password.isEmpty() && email.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Email is required when setting a staff login password.");
        }
        if (!email.isEmpty() && password.length() < 6) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Staff password must be at least 6 characters.");
        }
        if (!email.isEmpty() && userRepository.existsByEmailIgnoreCase(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "An account with this email already exists.");
        }

        StaffUser staff = StaffUser.builder()
                .company(company)
                .fullName(req.fullName().trim())
                .phone(req.phone().trim())
                .email(email)
                .permissionRole(req.permissionRole() != null ? req.permissionRole().trim().toUpperCase() : "EDITOR")
                .restrictedPermissionsJson(req.restrictedPermissionsJson())
                .assignedSupervisorName(req.assignedSupervisorName() != null ? req.assignedSupervisorName().trim().toUpperCase() : "")
                .active(req.active() == null || req.active())
                .build();
        staff = staffUserRepository.save(staff);

        if (!email.isEmpty() && !password.isEmpty()) {
            AppUser staffLogin = AppUser.builder()
                    .email(email)
                    .passwordHash(passwordEncoder.encode(password))
                    .fullName(staff.getFullName())
                    .phone(staff.getPhone())
                    .role(Role.COMPANY)
                    .active(staff.isActive())
                    .company(company)
                    .staffUserId(staff.getId())
                    .build();
            userRepository.save(staffLogin);
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(toStaffDto(staff));
    }

    @PutMapping("/staff-users/{id}")
    @Transactional
    public ResponseEntity<StaffUserDto> updateStaffUser(
            @AuthenticationPrincipal AppUser user,
            @PathVariable Long id,
            @RequestBody StaffUserRequest req) {
        requireOwner(user);
        taskPermissionService.requireTask(user, TaskPermissionService.USERS_MANAGE);
        ShutteringCompany company = requireCompany(user);
        Long cid = company.getId();
        StaffUser s = staffUserRepository.findByIdAndCompanyId(id, cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Staff user not found."));
        if (req.fullName() != null && !req.fullName().isBlank()) s.setFullName(req.fullName().trim());
        if (req.phone() != null && !req.phone().isBlank()) s.setPhone(req.phone().trim());
        if (req.email() != null) s.setEmail(req.email().trim().toLowerCase());
        if (req.permissionRole() != null && !req.permissionRole().isBlank()) {
            s.setPermissionRole(req.permissionRole().trim().toUpperCase());
        }
        if (req.restrictedPermissionsJson() != null) s.setRestrictedPermissionsJson(req.restrictedPermissionsJson());
        if (req.assignedSupervisorName() != null) {
            s.setAssignedSupervisorName(req.assignedSupervisorName().trim().toUpperCase());
        }
        if (req.active() != null) s.setActive(req.active());
        s = staffUserRepository.save(s);

        Optional<AppUser> existingLogin = userRepository.findByStaffUserId(s.getId());
        String newPwd = req.password() != null ? req.password() : "";
        String email = s.getEmail() != null ? s.getEmail().trim().toLowerCase() : "";

        if (existingLogin.isPresent()) {
            AppUser login = existingLogin.get();
            if (!email.isEmpty() && !email.equalsIgnoreCase(login.getEmail())) {
                if (userRepository.existsByEmailIgnoreCase(email)) {
                    throw new ApiException(HttpStatus.CONFLICT, "An account with this email already exists.");
                }
                login.setEmail(email);
            }
            login.setFullName(s.getFullName());
            login.setPhone(s.getPhone());
            login.setActive(s.isActive());
            if (!newPwd.isEmpty()) {
                if (newPwd.length() < 6) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Staff password must be at least 6 characters.");
                }
                login.setPasswordHash(passwordEncoder.encode(newPwd));
            }
            userRepository.save(login);
        } else if (!email.isEmpty() && !newPwd.isEmpty()) {
            if (newPwd.length() < 6) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Staff password must be at least 6 characters.");
            }
            if (userRepository.existsByEmailIgnoreCase(email)) {
                throw new ApiException(HttpStatus.CONFLICT, "An account with this email already exists.");
            }
            AppUser login = AppUser.builder()
                    .email(email)
                    .passwordHash(passwordEncoder.encode(newPwd))
                    .fullName(s.getFullName())
                    .phone(s.getPhone())
                    .role(Role.COMPANY)
                    .active(s.isActive())
                    .company(company)
                    .staffUserId(s.getId())
                    .build();
            userRepository.save(login);
        }

        return ResponseEntity.ok(toStaffDto(s));
    }

    @DeleteMapping("/staff-users/{id}")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteStaffUser(@AuthenticationPrincipal AppUser user, @PathVariable Long id) {
        requireOwner(user);
        taskPermissionService.requireTask(user, TaskPermissionService.USERS_MANAGE);
        Long cid = requireCompany(user).getId();
        StaffUser s = staffUserRepository.findByIdAndCompanyId(id, cid)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Staff user not found."));
        userRepository.deleteByStaffUserId(s.getId());
        staffUserRepository.delete(s);
        return ResponseEntity.ok(Map.of("message", "Staff user removed."));
    }

    private void requireOwner(AppUser user) {
        if (user == null || user.getStaffUserId() != null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the account owner can create users or manage permissions.");
        }
    }

    // --- Import Data ---

    @PostMapping("/import-data")
    @Transactional
    public ResponseEntity<ImportDataResultDto> importData(
            @AuthenticationPrincipal AppUser user,
            @RequestBody ImportDataRequest req) {
        taskPermissionService.requireTask(user, TaskPermissionService.IMPORT_DATA);
        ShutteringCompany company = requireCompany(user);
        if (req == null || req.targetType() == null || req.csvText() == null || req.csvText().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Target type and CSV data are required.");
        }
        String target = req.targetType().trim().toUpperCase();
        String[] lines = req.csvText().split("\\r?\\n");
        int count = 0;

        for (String line : lines) {
            String trimmed = line.trim();
            if (trimmed.isEmpty() || trimmed.toLowerCase().startsWith("name,") || trimmed.toLowerCase().startsWith("itemname,")) {
                continue;
            }
            String[] cols = trimmed.split(",");
            if (target.equals("INVENTORY") && cols.length >= 2) {
                String cleanName = cols[0].trim().toUpperCase(java.util.Locale.ROOT).replaceAll("\\s+", " ");
                boolean exists = inventoryRepository.findByCompanyIdOrderByIdAsc(company.getId()).stream()
                        .anyMatch(it -> it.getItemName() != null && it.getItemName().trim().toUpperCase(java.util.Locale.ROOT).replaceAll("\\s+", " ").equals(cleanName));
                if (exists) {
                    continue;
                }
                InventoryItem item = InventoryItem.builder()
                        .company(company)
                        .itemName(cleanName)
                        .category(cols[1].trim())
                        .availableQty(cols.length > 2 ? parseIntSafe(cols[2], 0) : 0)
                        .unitWeightKg(cols.length > 3 ? parseDoubleSafe(cols[3], 10.0) : 10.0)
                        .dailyRate(cols.length > 4 ? parseBigDecimalSafe(cols[4], BigDecimal.ONE) : BigDecimal.ONE)
                        .issuedQty(0)
                        .lostQty(0)
                        .build();
                inventoryRepository.save(item);
                count++;
            } else if (target.equals("PARTIES") && cols.length >= 1) {
                Party party = Party.builder()
                        .company(company)
                        .name(cols[0].trim())
                        .phone(cols.length > 1 ? cols[1].trim() : "")
                        .gstin(cols.length > 2 ? cols[2].trim().toUpperCase() : "")
                        .city(cols.length > 3 ? cols[3].trim() : "")
                        .build();
                partyRepository.save(party);
                count++;
            }
        }

        return ResponseEntity.ok(new ImportDataResultDto(count, "Successfully imported " + count + " " + target.toLowerCase() + " records."));
    }

    @PostMapping("/import-data/clear-all")
    @Transactional
    public ResponseEntity<Map<String, String>> clearAllCompanyData(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.IMPORT_DATA);
        Long cid = requireCompany(user).getId();
        paymentRecordRepository.deleteByCompanyId(cid);
        otherChargeRepository.deleteByCompanyId(cid);
        challanRepository.deleteByCompanyId(cid);
        invoiceRepository.deleteByCompanyId(cid);
        saleInvoiceRepository.deleteByCompanyId(cid);
        stockTxRepository.deleteByCompanyId(cid);
        dailyStockEntryRepository.deleteByCompanyId(cid);
        dailyStockMetaRepository.deleteByCompanyId(cid);
        productionRecordRepository.deleteByCompanyId(cid);
        vendorChallanRepository.deleteByCompanyId(cid);
        masterSheetEntryRepository.deleteByCompanyId(cid);
        agreementRepository.deleteByCompanyId(cid);
        quotationRepository.deleteByCompanyId(cid);
        quotationTableConfigRepository.deleteByCompanyId(cid);
        siteRepository.deleteByCompanyId(cid);
        inventoryRepository.deleteByCompanyId(cid);
        itemCategoryRepository.deleteByCompanyId(cid);
        partyRepository.deleteByCompanyId(cid);
        vendorRepository.deleteByCompanyId(cid);
        return ResponseEntity.ok(Map.of("message", "All workspace data cleared successfully."));
    }

    // --- Software Usage Bills ---

    @GetMapping("/usage-bills")
    public ResponseEntity<List<UsageBillDto>> getUsageBills(@AuthenticationPrincipal AppUser user) {
        taskPermissionService.requireTask(user, TaskPermissionService.INVOICES_VIEW);
        ShutteringCompany company = requireCompany(user);
        Long cid = company.getId();
        long activeSites = siteRepository.countByCompanyId(cid);
        long invoicesCount = invoiceRepository.countByCompanyId(cid);
        BigDecimal totalBilling = invoiceRepository.findByCompanyIdOrderByCreatedAtDesc(cid).stream()
                .map(RentalInvoice::getTotalAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        YearMonth ym = YearMonth.now();
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("MMMM yyyy");

        BigDecimal fee = "FREE_TRIAL".equals(company.getPlanType())
                ? BigDecimal.ZERO
                : BigDecimal.valueOf(499);
        LocalDate dueDate = ym.atEndOfMonth().plusDays(10);

        return ResponseEntity.ok(List.of(
                new UsageBillDto(
                        ym.format(fmt),
                        company.getPlanType(),
                        activeSites,
                        invoicesCount,
                        totalBilling.setScale(2, RoundingMode.HALF_UP),
                        fee,
                        dueDate.toString(),
                        fee.compareTo(BigDecimal.ZERO) == 0 ? LocalDate.now().toString() : "",
                        fee.compareTo(BigDecimal.ZERO) == 0 ? "FREE TRIAL" : "PAID"
                )
        ));
    }

    // --- Helpers ---

    private ShutteringCompany requireCompany(AppUser user) {
        if (user == null || user.getCompany() == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Company account required.");
        }
        return companyRepository.findById(user.getCompany().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Company not found."));
    }

    private CompanySettings getOrInitSettings(ShutteringCompany company) {
        return settingsRepository.findByCompanyId(company.getId())
                .orElseGet(() -> settingsRepository.save(CompanySettings.builder().company(company).build()));
    }

    private CompanySettingsDto toSettingsDto(CompanySettings s) {
        return new CompanySettingsDto(
                s.getLogoDataUrl(),
                s.getSignatureDataUrl(),
                Boolean.TRUE.equals(s.getAddSignatureOnPdf()),
                s.getOrgRegNo(),
                s.getOfficeAddress1(),
                s.getOfficeAddress2(),
                s.getOfficePlace(),
                s.getOfficePincode(),
                s.getOfficeState(),
                s.getGodownAddress1(),
                s.getGodownAddress2(),
                s.getGodownPlace(),
                s.getGodownPincode(),
                s.getGodownState(),
                s.getHsnCode(),
                s.getSacCode(),
                Boolean.TRUE.equals(s.getApplySacOnRental()),
                s.getPanNumber(),
                s.getEwayUsername(),
                s.getEwayPassword(),
                s.getEinvoiceUsername(),
                s.getEinvoicePassword(),
                s.getGmailEmail(),
                s.getGmailAppPassword(),
                s.getChallanPrefix(),
                s.getReceivingPrefix(),
                s.getChallanDigits() != null ? s.getChallanDigits() : 4,
                s.getChallanFormat() != null ? s.getChallanFormat() : "FORMAT_2027",
                s.getChallanTerms(),
                s.getAgreementTerms(),
                s.getIronRatePerKg(),
                s.getQuotationTerms(),
                s.getPdfFont() != null ? s.getPdfFont() : "FONT_1",
                s.getPdfFontSize() != null ? s.getPdfFontSize() : "MEDIUM",
                s.getInvoicePrefix(),
                s.getInvoiceDigits() != null ? s.getInvoiceDigits() : 4,
                s.getSgstRate() != null ? s.getSgstRate() : new BigDecimal("9.00"),
                s.getCgstRate() != null ? s.getCgstRate() : new BigDecimal("9.00"),
                s.getDefaultGstPercent(),
                s.getBankName(),
                s.getAccountNumber(),
                s.getIfscCode(),
                s.getBankDetailsGst(),
                s.getBankDetailsNonGst(),
                s.getUpiId(),
                s.getUpiIdNonGst(),
                s.getInvoiceTitle(),
                s.getInvoiceTerms(),
                s.getSaleInvoicePrefix() != null ? s.getSaleInvoicePrefix() : "SL",
                s.getSaleInvoiceDigits() != null ? s.getSaleInvoiceDigits() : 4,
                s.getSaleInvoiceTerms(),
                s.isEnableGst(),
                s.isEnableEwayBill(),
                s.isEnableSiteTransfer(),
                s.isEnableExcessQty(),
                s.isEnableLossCharges(),
                s.getEnableRecurringBills() != null ? s.getEnableRecurringBills() : true,
                s.getEnableNewBillFormat() != null ? s.getEnableNewBillFormat() : true,
                s.getEnableMixBilling() != null ? s.getEnableMixBilling() : true,
                Boolean.TRUE.equals(s.getEnableThermalPrinter()),
                Boolean.TRUE.equals(s.getEnableOneDayDiscount()),
                Boolean.TRUE.equals(s.getEnableOtherStore()),
                Boolean.TRUE.equals(s.getEnableMinimumDays()),
                Boolean.TRUE.equals(s.getEnable30DaysMonth()),
                Boolean.TRUE.equals(s.getEnableCompletedMonthlyCycles()),
                Boolean.TRUE.equals(s.getEnableAdvanceInvoicing()),
                s.getPdfLanguage() != null ? s.getPdfLanguage() : "English",
                s.getBackupEmail(),
                s.getFinancialYear(),
                (s.getGstApiKey() != null && !s.getGstApiKey().isBlank())
                        ? (s.getGstApiProvider() != null && !s.getGstApiProvider().isBlank() ? s.getGstApiProvider() : "APPYFLOW")
                        : (envGstApiKey != null && !envGstApiKey.isBlank()
                                ? (envGstApiProvider != null && !envGstApiProvider.isBlank() ? envGstApiProvider.trim().toUpperCase() : "APPYFLOW")
                                : (s.getGstApiProvider() != null && !s.getGstApiProvider().isBlank() ? s.getGstApiProvider() : "APPYFLOW")),
                "",
                s.getGstApiUrl() != null ? s.getGstApiUrl() : "",
                (s.getGstApiKey() != null && !s.getGstApiKey().isBlank())
                        || (envGstApiKey != null && !envGstApiKey.isBlank()),
                false
        );
    }

    private StaffUserDto toStaffDto(StaffUser s) {
        boolean hasLogin = userRepository.findByStaffUserId(s.getId()).isPresent();
        return new StaffUserDto(
                s.getId(), s.getFullName(), s.getPhone(), s.getEmail(), s.getPermissionRole(),
                s.getRestrictedPermissionsJson(),
                s.getAssignedSupervisorName() != null ? s.getAssignedSupervisorName() : "",
                s.isActive(), hasLogin, s.getCreatedAt()
        );
    }

    private static int parseIntSafe(String s, int def) {
        try { return Integer.parseInt(s.trim()); } catch (Exception e) { return def; }
    }

    private static double parseDoubleSafe(String s, double def) {
        try { return Double.parseDouble(s.trim()); } catch (Exception e) { return def; }
    }

    private static BigDecimal parseBigDecimalSafe(String s, BigDecimal def) {
        try { return new BigDecimal(s.trim()); } catch (Exception e) { return def; }
    }
}
