package com.shuttering.app.repository;

import com.shuttering.app.entity.ProductionRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface ProductionRecordRepository extends JpaRepository<ProductionRecord, Long> {
    List<ProductionRecord> findByCompanyIdOrderByProductionDateDescCreatedAtDesc(Long companyId);
    List<ProductionRecord> findByCompanyIdAndProductionDateOrderByCreatedAtDesc(Long companyId, LocalDate productionDate);
    Optional<ProductionRecord> findByIdAndCompanyId(Long id, Long companyId);
    void deleteByCompanyIdAndInventoryItemId(Long companyId, Long inventoryItemId);
    void deleteByCompanyId(Long companyId);
}
