package com.shuttering.app.repository;

import com.shuttering.app.entity.SaleInvoice;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface SaleInvoiceRepository extends JpaRepository<SaleInvoice, Long> {
    List<SaleInvoice> findByCompanyIdOrderByCreatedAtDesc(Long companyId);
    List<SaleInvoice> findByCompanyIdAndSaleDateOrderByCreatedAtDesc(Long companyId, LocalDate date);
    Optional<SaleInvoice> findByIdAndCompanyId(Long id, Long companyId);
    long countByCompanyId(Long companyId);
    void deleteByCompanyId(Long companyId);
}
