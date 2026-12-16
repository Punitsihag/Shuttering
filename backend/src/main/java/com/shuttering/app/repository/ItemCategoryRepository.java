package com.shuttering.app.repository;

import com.shuttering.app.entity.ItemCategory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ItemCategoryRepository extends JpaRepository<ItemCategory, Long> {
    List<ItemCategory> findByCompanyIdOrderByNameAsc(Long companyId);
    Optional<ItemCategory> findByIdAndCompanyId(Long id, Long companyId);
    Optional<ItemCategory> findByCompanyIdAndNameIgnoreCase(Long companyId, String name);
    void deleteByCompanyId(Long companyId);
}
