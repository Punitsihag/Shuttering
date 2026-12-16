package com.shuttering.app.repository;

import com.shuttering.app.entity.Quotation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface QuotationRepository extends JpaRepository<Quotation, Long> {
    List<Quotation> findByCompanyIdOrderByCreatedAtDesc(Long companyId);
    Optional<Quotation> findByIdAndCompanyId(Long id, Long companyId);
    long countByCompanyId(Long companyId);
    void deleteByCompanyId(Long companyId);
}
