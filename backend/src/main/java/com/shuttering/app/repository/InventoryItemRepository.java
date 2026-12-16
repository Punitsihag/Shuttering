package com.shuttering.app.repository;

import com.shuttering.app.entity.InventoryItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface InventoryItemRepository extends JpaRepository<InventoryItem, Long> {
    List<InventoryItem> findByCompanyIdOrderByIdAsc(Long companyId);
    Optional<InventoryItem> findByIdAndCompanyId(Long id, Long companyId);
    long countByCompanyId(Long companyId);
    void deleteByCompanyId(Long companyId);
}
