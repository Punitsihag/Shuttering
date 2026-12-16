package com.shuttering.app.repository;

import com.shuttering.app.entity.SiteAgreement;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SiteAgreementRepository extends JpaRepository<SiteAgreement, Long> {
    List<SiteAgreement> findByCompanyIdOrderByCreatedAtDesc(Long companyId);
    Optional<SiteAgreement> findByIdAndCompanyId(Long id, Long companyId);
    long countByCompanyId(Long companyId);
    void deleteByCompanyId(Long companyId);
}
