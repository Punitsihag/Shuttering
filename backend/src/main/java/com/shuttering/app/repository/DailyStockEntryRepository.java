package com.shuttering.app.repository;

import com.shuttering.app.entity.DailyStockEntry;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface DailyStockEntryRepository extends JpaRepository<DailyStockEntry, Long> {
    List<DailyStockEntry> findByCompanyIdAndStockDate(Long companyId, LocalDate stockDate);
    Optional<DailyStockEntry> findByCompanyIdAndStockDateAndInventoryItemId(Long companyId, LocalDate stockDate, Long inventoryItemId);
    List<DailyStockEntry> findByCompanyIdAndInventoryItemIdAndStockDateAfterOrderByStockDateAsc(Long companyId, Long inventoryItemId, LocalDate stockDate);
    Optional<DailyStockEntry> findTopByCompanyIdAndInventoryItemIdAndStockDateBeforeOrderByStockDateDesc(Long companyId, Long inventoryItemId, LocalDate stockDate);
    Optional<DailyStockEntry> findTopByCompanyIdAndInventoryItemIdOrderByStockDateDesc(Long companyId, Long inventoryItemId);
    List<DailyStockEntry> findByCompanyIdAndStockDateBeforeOrderByStockDateDesc(Long companyId, LocalDate stockDate);
    void deleteByCompanyIdAndInventoryItemId(Long companyId, Long inventoryItemId);
    void deleteByCompanyIdAndStockDate(Long companyId, LocalDate stockDate);
    void deleteByCompanyId(Long companyId);
}
