package com.shuttering.app.repository;

import com.shuttering.app.entity.Challan;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface ChallanRepository extends JpaRepository<Challan, Long> {
    Optional<Challan> findByIdAndCompanyId(Long id, Long companyId);
    List<Challan> findByCompanyIdOrderByCreatedAtDesc(Long companyId);
    List<Challan> findByCompanyIdAndSiteIdOrderByCreatedAtDesc(Long companyId, Long siteId);
    List<Challan> findByCompanyIdAndInventoryItemId(Long companyId, Long inventoryItemId);
    List<Challan> findByCompanyIdAndChallanDateOrderByCreatedAtDesc(Long companyId, LocalDate challanDate);
    long countByCompanyId(Long companyId);
    void deleteByCompanyId(Long companyId);
}
