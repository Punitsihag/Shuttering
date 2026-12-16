package com.shuttering.app.repository;

import com.shuttering.app.entity.OtherCharge;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface OtherChargeRepository extends JpaRepository<OtherCharge, Long> {
    List<OtherCharge> findByCompanyIdOrderByCreatedAtDesc(Long companyId);
    List<OtherCharge> findByCompanyIdAndChargeDateOrderByCreatedAtDesc(Long companyId, LocalDate date);
    List<OtherCharge> findByCompanyIdAndSiteIdOrderByCreatedAtDesc(Long companyId, Long siteId);
    void deleteByCompanyId(Long companyId);
}
