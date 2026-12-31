package com.shuttering.app.service;

import com.shuttering.app.dto.Dtos.*;
import com.shuttering.app.entity.*;
import com.shuttering.app.exception.ApiException;
import com.shuttering.app.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.InputStream;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

@Service
@RequiredArgsConstructor
public class DailyGodownStockService {

    private final InventoryItemRepository inventoryRepository;
    private final ItemCategoryRepository itemCategoryRepository;
    private final DailyStockEntryRepository dailyStockEntryRepository;
    private final DailyStockMetaRepository dailyStockMetaRepository;
    private final ProductionRecordRepository productionRecordRepository;
    private final ObjectMapper objectMapper;

    public DailyStockSheetDto getDailySheet(ShutteringCompany company, LocalDate requestedDate) {
        LocalDate date = requestedDate != null ? requestedDate : LocalDate.now();
        Long cid = company.getId();

        List<InventoryItem> items = new ArrayList<>(inventoryRepository.findByCompanyIdOrderByIdAsc(cid));
        items.sort(Comparator
                .comparing((InventoryItem i) -> Boolean.TRUE.equals(i.getIsRepair()))
                .thenComparingInt(i -> i.getSortOrder() != null ? i.getSortOrder() : 0)
                .thenComparingLong(InventoryItem::getId));

        Map<Long, DailyStockEntry> todayMap = new HashMap<>();
        for (DailyStockEntry e : dailyStockEntryRepository.findByCompanyIdAndStockDate(cid, date)) {
            todayMap.put(e.getInventoryItem().getId(), e);
        }

        // Preload latest entry strictly before date per item for fast O(N) rollover
        Map<Long, DailyStockEntry> prevMap = new HashMap<>();
        for (DailyStockEntry e : dailyStockEntryRepository.findByCompanyIdAndStockDateBeforeOrderByStockDateDesc(cid, date)) {
            prevMap.putIfAbsent(e.getInventoryItem().getId(), e);
        }

        // Group rows preserving order
        Map<String, List<DailyStockRowDto>> grouped = new LinkedHashMap<>();
        Map<String, Boolean> repairMap = new LinkedHashMap<>();

        int totalOpening = 0;
        int totalReceived = 0;
        int totalProduction = 0;
        int totalIssued = 0;
        int totalClosing = 0;
        double goodWeightKg = 0.0;
        double repairWeightKg = 0.0;

        for (InventoryItem item : items) {
            DailyStockEntry entry = todayMap.get(item.getId());
            DailyStockEntry prev = prevMap.get(item.getId());
            boolean isRepair = Boolean.TRUE.equals(item.getIsRepair())
                    || "Repair Materials".equalsIgnoreCase(item.getCategory());
            String cat = (item.getCategory() != null && !item.getCategory().isBlank()) ? item.getCategory().trim() : "Uncategorized";

            int opening;
            int received;
            int production;
            int issued;
            String notes = "";
            boolean hasEntry = entry != null;
            String carriedFrom = null;
            String updatedBy = null;

            if (entry != null) {
                opening = entry.getOpeningQty();
                received = entry.getReceivedQty();
                production = entry.getProductionQty();
                issued = entry.getIssuedQty();
                notes = entry.getNotes() != null ? entry.getNotes() : "";
                updatedBy = entry.getUpdatedBy();
            } else if (prev != null) {
                opening = prev.getClosingQty();
                received = 0;
                production = 0;
                issued = 0;
                carriedFrom = prev.getStockDate().toString();
            } else {
                opening = item.getAvailableQty();
                received = 0;
                production = 0;
                issued = 0;
            }

            int closing = opening + received + production - issued;
            double wt = item.getUnitWeightKg();
            double totalWt = round2(closing * wt);

            DailyStockRowDto row = new DailyStockRowDto(
                    item.getId(),
                    item.getItemName() != null ? item.getItemName().toUpperCase(Locale.ROOT) : "",
                    cat,
                    isRepair,
                    item.getSortOrder() != null ? item.getSortOrder() : 0,
                    opening,
                    received,
                    production,
                    issued,
                    closing,
                    wt,
                    totalWt,
                    notes,
                    hasEntry,
                    carriedFrom,
                    updatedBy
            );

            String sectionKey = isRepair ? "Repair Materials" : cat;
            grouped.computeIfAbsent(sectionKey, k -> new ArrayList<>()).add(row);
            repairMap.putIfAbsent(sectionKey, isRepair);

            totalOpening += opening;
            totalReceived += received;
            totalProduction += production;
            totalIssued += issued;
            totalClosing += closing;
            if (isRepair) {
                repairWeightKg += totalWt;
            } else {
                goodWeightKg += totalWt;
            }
        }

        List<DailyStockSectionDto> sections = new ArrayList<>();
        for (var e : grouped.entrySet()) {
            List<DailyStockRowDto> secRows = e.getValue();
            int sOpen = 0, sRec = 0, sProd = 0, sIss = 0, sClose = 0;
            double sWt = 0.0;
            for (DailyStockRowDto r : secRows) {
                sOpen += r.openingQty();
                sRec += r.receivedQty();
                sProd += r.productionQty();
                sIss += r.issuedQty();
                sClose += r.closingQty();
                sWt += r.totalWeightKg();
            }
            sections.add(new DailyStockSectionDto(
                    e.getKey(),
                    Boolean.TRUE.equals(repairMap.get(e.getKey())),
                    sOpen, sRec, sProd, sIss, sClose,
                    round2(sWt),
                    secRows
            ));
        }

        DailyStockMeta meta = dailyStockMetaRepository.findByCompanyIdAndStockDate(cid, date)
                .or(() -> dailyStockMetaRepository.findTopByCompanyIdAndStockDateBeforeOrderByStockDateDesc(cid, date))
                .orElse(null);
        int runningIn = meta != null ? meta.getRunningMaterialIn() : 0;
        String metaNotes = dailyStockMetaRepository.findByCompanyIdAndStockDate(cid, date)
                .map(DailyStockMeta::getNotes)
                .orElse("");

        double goodRounded = round2(goodWeightKg);
        double repairRounded = round2(repairWeightKg);
        double totalKg = round2(goodRounded + repairRounded);
        double totalMt = round3(totalKg / 1000.0);

        return new DailyStockSheetDto(
                date,
                date.minusDays(1),
                runningIn,
                metaNotes != null ? metaNotes : "",
                totalOpening,
                totalReceived,
                totalProduction,
                totalIssued,
                totalClosing,
                goodRounded,
                repairRounded,
                totalKg,
                totalMt,
                items.size(),
                sections
        );
    }

    @Transactional
    public DailyStockSheetDto saveDailyEntries(ShutteringCompany company, AppUser user, SaveDailyStockRequest req) {
        if (req == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Daily stock payload is required.");
        }
        LocalDate date = req.stockDate() != null ? req.stockDate() : LocalDate.now();
        Long cid = company.getId();
        String actor = user != null ? user.getEmail() : "system";

        if (req.runningMaterialIn() != null || req.notes() != null) {
            DailyStockMeta meta = dailyStockMetaRepository.findByCompanyIdAndStockDate(cid, date)
                    .orElseGet(() -> DailyStockMeta.builder()
                            .company(company)
                            .stockDate(date)
                            .build());
            if (req.runningMaterialIn() != null) {
                meta.setRunningMaterialIn(Math.max(0, req.runningMaterialIn()));
            }
            if (req.notes() != null) {
                meta.setNotes(req.notes().trim());
            }
            dailyStockMetaRepository.save(meta);
        }

        if (req.rows() != null) {
            for (DailyStockRowInput input : req.rows()) {
                if (input == null || input.inventoryItemId() == null) continue;
                InventoryItem item = inventoryRepository.findByIdAndCompanyId(input.inventoryItemId(), cid)
                        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Inventory item not found: " + input.inventoryItemId()));

                DailyStockEntry entry = getOrInitEntryForDate(company, item, date);
                if (input.openingQty() != null) {
                    entry.setOpeningQty(Math.max(0, input.openingQty()));
                }
                if (input.receivedQty() != null) {
                    entry.setReceivedQty(Math.max(0, input.receivedQty()));
                }
                if (input.productionQty() != null) {
                    entry.setProductionQty(Math.max(0, input.productionQty()));
                }
                if (input.issuedQty() != null) {
                    entry.setIssuedQty(Math.max(0, input.issuedQty()));
                }
                if (input.notes() != null) {
                    entry.setNotes(input.notes().trim());
                }
                entry.setClosingQty(entry.getOpeningQty() + entry.getReceivedQty() + entry.getProductionQty() - entry.getIssuedQty());
                entry.setUpdatedBy(actor);
                dailyStockEntryRepository.save(entry);

                cascadeForwardAndSyncInventory(company, item, date, entry.getClosingQty());
            }
        }

        return getDailySheet(company, date);
    }

    /**
     * Automatically updates daily godown ledger when a Challan or Stock Transaction occurs
     * and cascades closing stock -> next day opening stock forward.
     */
    @Transactional
    public void applyMovementDelta(
            ShutteringCompany company,
            InventoryItem item,
            LocalDate date,
            int receivedDelta,
            int productionDelta,
            int issuedDelta,
            String actor) {
        applyMovementDelta(company, item, date, receivedDelta, productionDelta, issuedDelta, actor, item != null ? item.getAvailableQty() : 0);
    }

    @Transactional
    public void applyMovementDelta(
            ShutteringCompany company,
            InventoryItem item,
            LocalDate date,
            int receivedDelta,
            int productionDelta,
            int issuedDelta,
            String actor,
            int fallbackOpeningQty) {
        if (company == null || item == null) return;
        if (receivedDelta == 0 && productionDelta == 0 && issuedDelta == 0) return;

        LocalDate targetDate = date != null ? date : LocalDate.now();
        DailyStockEntry entry = getOrInitEntryForDate(company, item, targetDate, fallbackOpeningQty);
        entry.setReceivedQty(Math.max(0, entry.getReceivedQty() + receivedDelta));
        entry.setProductionQty(Math.max(0, entry.getProductionQty() + productionDelta));
        entry.setIssuedQty(Math.max(0, entry.getIssuedQty() + issuedDelta));
        entry.setClosingQty(entry.getOpeningQty() + entry.getReceivedQty() + entry.getProductionQty() - entry.getIssuedQty());
        if (actor != null && !actor.isBlank()) {
            entry.setUpdatedBy(actor);
        }
        dailyStockEntryRepository.save(entry);

        cascadeForwardAndSyncInventory(company, item, targetDate, entry.getClosingQty());
    }

    @Transactional
    public ProductionRecordDto createProductionRecord(ShutteringCompany company, AppUser user, ProductionRecordRequest req) {
        if (req == null || req.inventoryItemId() == null || req.quantity() == null || req.quantity() <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Item and positive production quantity are required.");
        }
        InventoryItem item = inventoryRepository.findByIdAndCompanyId(req.inventoryItemId(), company.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Inventory item not found."));
        LocalDate prodDate = req.productionDate() != null ? req.productionDate() : LocalDate.now();
        int qty = req.quantity();
        double unitWt = item.getUnitWeightKg();
        double totalWt = round2(qty * unitWt);
        String actor = user != null ? user.getEmail() : "system";

        ProductionRecord rec = ProductionRecord.builder()
                .company(company)
                .inventoryItem(item)
                .productionDate(prodDate)
                .quantity(qty)
                .unitWeightKg(unitWt)
                .totalWeightKg(totalWt)
                .batchNo(req.batchNo() != null ? req.batchNo().trim() : "")
                .notes(req.notes() != null ? req.notes().trim() : "")
                .createdBy(actor)
                .build();
        rec = productionRecordRepository.save(rec);

        applyMovementDelta(company, item, prodDate, 0, qty, 0, actor);
        return toProductionDto(rec);
    }

    @Transactional
    public void deleteProductionRecord(ShutteringCompany company, AppUser user, Long id) {
        ProductionRecord rec = productionRecordRepository.findByIdAndCompanyId(id, company.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Production record not found."));
        String actor = user != null ? user.getEmail() : "system";
        applyMovementDelta(company, rec.getInventoryItem(), rec.getProductionDate(), 0, -rec.getQuantity(), 0, actor);
        productionRecordRepository.delete(rec);
    }

    @Transactional
    public int deleteAllProductionRecords(ShutteringCompany company, AppUser user) {
        Long cid = company.getId();
        String actor = user != null ? user.getEmail() : "system";
        List<ProductionRecord> all = productionRecordRepository.findByCompanyIdOrderByProductionDateDescCreatedAtDesc(cid);
        for (ProductionRecord rec : all) {
            if (rec.getInventoryItem() != null) {
                applyMovementDelta(company, rec.getInventoryItem(), rec.getProductionDate(), 0, -rec.getQuantity(), 0, actor);
            }
        }
        productionRecordRepository.deleteByCompanyId(cid);
        return all.size();
    }

    @Transactional
    public DailyStockSheetDto clearDailySheet(ShutteringCompany company, LocalDate requestedDate) {
        LocalDate date = requestedDate != null ? requestedDate : LocalDate.now();
        Long cid = company.getId();
        dailyStockEntryRepository.deleteByCompanyIdAndStockDate(cid, date);
        dailyStockMetaRepository.deleteByCompanyIdAndStockDate(cid, date);
        return getDailySheet(company, date);
    }

    public List<ProductionRecordDto> listProductionRecords(ShutteringCompany company, LocalDate date) {
        Long cid = company.getId();
        List<ProductionRecord> list = date != null
                ? productionRecordRepository.findByCompanyIdAndProductionDateOrderByCreatedAtDesc(cid, date)
                : productionRecordRepository.findByCompanyIdOrderByProductionDateDescCreatedAtDesc(cid);
        return list.stream().map(this::toProductionDto).toList();
    }

    @Transactional
    public ChandigarhImportResultDto importChandigarhTemplate(ShutteringCompany company, AppUser user) {
        try (InputStream is = new ClassPathResource("chandigarh_branch_stock.json").getInputStream()) {
            JsonNode root = objectMapper.readTree(is);
            LocalDate baselineDate = LocalDate.parse(root.path("stockDate").asString("2026-12-27"));
            int runningIn = root.path("runningMaterialIn").asInt(2400);
            List<TemplateImportItemInput> items = new ArrayList<>();
            for (JsonNode n : root.path("items")) {
                items.add(new TemplateImportItemInput(
                        n.path("itemName").asString(""),
                        n.path("category").asString("Uncategorized"),
                        n.path("isRepair").asBoolean(false),
                        n.path("sortOrder").asInt(0),
                        n.path("openingQty").asInt(0),
                        n.path("receivedQty").asInt(0),
                        0,
                        n.path("issuedQty").asInt(0),
                        n.path("unitWeightKg").asDouble(0.0)
                ));
            }
            return importItemsForDate(company, user, baselineDate, runningIn, items,
                    "Imported Chandigarh Branch daily stock report (" + items.size() + " items) as on " + baselineDate + ".");
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to read Chandigarh stock template: " + ex.getMessage());
        }
    }

    @Transactional
    public ChandigarhImportResultDto importExcelItems(ShutteringCompany company, AppUser user, BulkExcelImportRequest req) {
        if (req == null || req.items() == null || req.items().isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "No stock items found to import.");
        }
        LocalDate stockDate = req.stockDate() != null ? req.stockDate() : LocalDate.now();
        int runningIn = req.runningMaterialIn() != null ? Math.max(0, req.runningMaterialIn()) : 0;
        return importItemsForDate(company, user, stockDate, runningIn, req.items(),
                "Imported " + req.items().size() + " items from Excel for " + stockDate + ".");
    }

    private ChandigarhImportResultDto importItemsForDate(
            ShutteringCompany company,
            AppUser user,
            LocalDate baselineDate,
            int runningIn,
            List<TemplateImportItemInput> inputItems,
            String message) {
        Long cid = company.getId();
        String actor = user != null ? user.getEmail() : "system";

        Map<String, ItemCategory> catMap = new HashMap<>();
        for (ItemCategory c : itemCategoryRepository.findByCompanyIdOrderByNameAsc(cid)) {
            catMap.put(c.getName().trim().toLowerCase(), c);
        }

        // Match existing items by (category + normalized name + rounded weight)
        Map<String, InventoryItem> existingMap = new HashMap<>();
        for (InventoryItem i : inventoryRepository.findByCompanyIdOrderByIdAsc(cid)) {
            existingMap.put(itemMatchKey(i.getCategory(), i.getItemName(), i.getUnitWeightKg()), i);
        }

        int categoriesCreated = 0;
        int itemsCreated = 0;
        int itemsUpdated = 0;
        int entriesSaved = 0;
        double goodWt = 0.0;
        double repairWt = 0.0;

        int fallbackSort = 1;
        for (TemplateImportItemInput in : inputItems) {
            if (in == null || in.itemName() == null || in.itemName().isBlank()) continue;
            String name = in.itemName().trim().toUpperCase(Locale.ROOT);
            String cat = (in.category() != null && !in.category().isBlank()) ? in.category().trim() : "General";
            boolean isRepair = Boolean.TRUE.equals(in.isRepair()) || "Repair Materials".equalsIgnoreCase(cat);
            double wt = in.unitWeightKg() != null ? Math.max(0.0, in.unitWeightKg()) : 0.0;
            int sort = in.sortOrder() != null && in.sortOrder() > 0 ? in.sortOrder() : fallbackSort;
            fallbackSort++;

            String catKey = cat.toLowerCase();
            if (!catMap.containsKey(catKey)) {
                ItemCategory created = itemCategoryRepository.save(ItemCategory.builder()
                        .company(company)
                        .name(cat)
                        .isPlate(catKey.contains("plate") || catKey.contains("farma"))
                        .build());
                catMap.put(catKey, created);
                categoriesCreated++;
            }

            int opening = in.openingQty() != null ? Math.max(0, in.openingQty()) : 0;
            int received = in.receivedQty() != null ? Math.max(0, in.receivedQty()) : 0;
            int production = in.productionQty() != null ? Math.max(0, in.productionQty()) : 0;
            int issued = in.issuedQty() != null ? Math.max(0, in.issuedQty()) : 0;
            int closing = opening + received + production - issued;

            String matchKey = itemMatchKey(cat, name, wt);
            InventoryItem item = existingMap.get(matchKey);
            if (item == null) {
                item = InventoryItem.builder()
                        .company(company)
                        .itemName(name)
                        .itemSize("")
                        .category(cat)
                        .availableQty(Math.max(0, closing))
                        .issuedQty(0)
                        .lostQty(0)
                        .hiredQty(0)
                        .scrappedQty(0)
                        .soldQty(0)
                        .unitWeightKg(wt)
                        .dailyRate(BigDecimal.ZERO)
                        .unitValue(BigDecimal.ZERO)
                        .isRepair(isRepair)
                        .sortOrder(sort)
                        .build();
                item = inventoryRepository.save(item);
                existingMap.put(matchKey, item);
                itemsCreated++;
            } else {
                item.setIsRepair(isRepair);
                item.setSortOrder(sort);
                if (wt > 0) item.setUnitWeightKg(wt);
                inventoryRepository.save(item);
                itemsUpdated++;
            }

            final InventoryItem savedItem = item;
            DailyStockEntry entry = dailyStockEntryRepository
                    .findByCompanyIdAndStockDateAndInventoryItemId(cid, baselineDate, savedItem.getId())
                    .orElseGet(() -> DailyStockEntry.builder()
                            .company(company)
                            .inventoryItem(savedItem)
                            .stockDate(baselineDate)
                            .build());
            entry.setOpeningQty(opening);
            entry.setReceivedQty(received);
            entry.setProductionQty(production);
            entry.setIssuedQty(issued);
            entry.setClosingQty(closing);
            entry.setUpdatedBy(actor);
            dailyStockEntryRepository.save(entry);
            entriesSaved++;

            cascadeForwardAndSyncInventory(company, item, baselineDate, closing);

            double totalWt = closing * wt;
            if (isRepair) repairWt += totalWt;
            else goodWt += totalWt;
        }

        DailyStockMeta meta = dailyStockMetaRepository.findByCompanyIdAndStockDate(cid, baselineDate)
                .orElseGet(() -> DailyStockMeta.builder()
                        .company(company)
                        .stockDate(baselineDate)
                        .build());
        meta.setRunningMaterialIn(runningIn);
        dailyStockMetaRepository.save(meta);

        double gRound = round2(goodWt);
        double rRound = round2(repairWt);
        return new ChandigarhImportResultDto(
                categoriesCreated,
                itemsCreated,
                itemsUpdated,
                entriesSaved,
                baselineDate,
                gRound,
                rRound,
                round3((gRound + rRound) / 1000.0),
                message
        );
    }

    private DailyStockEntry getOrInitEntryForDate(ShutteringCompany company, InventoryItem item, LocalDate date) {
        return getOrInitEntryForDate(company, item, date, item.getAvailableQty());
    }

    private DailyStockEntry getOrInitEntryForDate(ShutteringCompany company, InventoryItem item, LocalDate date, int fallbackOpeningQty) {
        return dailyStockEntryRepository
                .findByCompanyIdAndStockDateAndInventoryItemId(company.getId(), date, item.getId())
                .orElseGet(() -> {
                    int opening = dailyStockEntryRepository
                            .findTopByCompanyIdAndInventoryItemIdAndStockDateBeforeOrderByStockDateDesc(company.getId(), item.getId(), date)
                            .map(DailyStockEntry::getClosingQty)
                            .orElse(fallbackOpeningQty);
                    return DailyStockEntry.builder()
                            .company(company)
                            .inventoryItem(item)
                            .stockDate(date)
                            .openingQty(opening)
                            .receivedQty(0)
                            .productionQty(0)
                            .issuedQty(0)
                            .closingQty(opening)
                            .build();
                });
    }

    private void cascadeForwardAndSyncInventory(ShutteringCompany company, InventoryItem item, LocalDate fromDate, int closingFromDate) {
        List<DailyStockEntry> future = dailyStockEntryRepository
                .findByCompanyIdAndInventoryItemIdAndStockDateAfterOrderByStockDateAsc(company.getId(), item.getId(), fromDate);
        int rolling = closingFromDate;
        for (DailyStockEntry next : future) {
            next.setOpeningQty(rolling);
            next.setClosingQty(rolling + next.getReceivedQty() + next.getProductionQty() - next.getIssuedQty());
            dailyStockEntryRepository.save(next);
            rolling = next.getClosingQty();
        }
        // Sync live availableQty with latest closing stock
        item.setAvailableQty(Math.max(0, rolling));
        inventoryRepository.save(item);
    }

    private ProductionRecordDto toProductionDto(ProductionRecord r) {
        return new ProductionRecordDto(
                r.getId(),
                r.getInventoryItem().getId(),
                r.getInventoryItem().getItemName() != null ? r.getInventoryItem().getItemName().toUpperCase(Locale.ROOT) : "",
                r.getInventoryItem().getCategory(),
                r.getProductionDate(),
                r.getQuantity(),
                r.getUnitWeightKg(),
                r.getTotalWeightKg(),
                r.getBatchNo() != null ? r.getBatchNo() : "",
                r.getNotes() != null ? r.getNotes() : "",
                r.getCreatedBy() != null ? r.getCreatedBy() : "",
                r.getCreatedAt()
        );
    }

    private static String itemMatchKey(String category, String name, double weight) {
        return (category != null ? category.trim().toLowerCase() : "")
                + "::" + (name != null ? name.trim().toLowerCase().replaceAll("\\s+", " ") : "")
                + "::" + Math.round(weight * 100.0);
    }

    private static double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }

    private static double round3(double v) {
        return Math.round(v * 1000.0) / 1000.0;
    }
}
