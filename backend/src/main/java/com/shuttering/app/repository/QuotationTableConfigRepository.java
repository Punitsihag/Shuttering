package com.shuttering.app.repository;

import com.shuttering.app.entity.QuotationTableConfig;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface QuotationTableConfigRepository extends JpaRepository<QuotationTableConfig, Long> {
    List<QuotationTableConfig> findByCompanyIdOrderByCreatedAtDesc(Long companyId);
    Optional<QuotationTableConfig> findByIdAndCompanyId(Long id, Long companyId);
    void deleteByCompanyId(Long companyId);
}
