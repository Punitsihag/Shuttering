package com.shuttering.app.repository;

import com.shuttering.app.entity.RentalInvoice;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RentalInvoiceRepository extends JpaRepository<RentalInvoice, Long> {
    List<RentalInvoice> findByCompanyIdOrderByCreatedAtDesc(Long companyId);
    Optional<RentalInvoice> findByIdAndCompanyId(Long id, Long companyId);
    long countByCompanyId(Long companyId);
    void deleteByCompanyId(Long companyId);
}
