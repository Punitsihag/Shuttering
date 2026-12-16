package com.shuttering.app.repository;

import com.shuttering.app.entity.Challan;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface ChallanRepository extends JpaRepository<Challan, Long> {
    List<Challan> findByCompanyIdOrderByCreatedAtDesc(Long companyId);
    List<Challan> findByCompanyIdAndSiteIdOrderByCreatedAtDesc(Long companyId, Long siteId);
    List<Challan> findByCompanyIdAndChallanDateOrderByCreatedAtDesc(Long companyId, LocalDate challanDate);
    long countByCompanyId(Long companyId);
    void deleteByCompanyId(Long companyId);
}
