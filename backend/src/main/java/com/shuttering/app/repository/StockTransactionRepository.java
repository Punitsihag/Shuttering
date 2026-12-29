package com.shuttering.app.repository;

import com.shuttering.app.entity.StockTransaction;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface StockTransactionRepository extends JpaRepository<StockTransaction, Long> {
    List<StockTransaction> findByCompanyIdOrderByCreatedAtDesc(Long companyId);
    List<StockTransaction> findByCompanyIdAndTransactionDateOrderByCreatedAtDesc(Long companyId, LocalDate date);
    Optional<StockTransaction> findByIdAndCompanyId(Long id, Long companyId);
    void deleteByCompanyIdAndInventoryItemId(Long companyId, Long inventoryItemId);
    void deleteByCompanyId(Long companyId);
}
