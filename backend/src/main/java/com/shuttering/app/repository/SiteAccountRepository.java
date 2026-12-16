package com.shuttering.app.repository;

import com.shuttering.app.entity.SiteAccount;
import com.shuttering.app.entity.SiteStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SiteAccountRepository extends JpaRepository<SiteAccount, Long> {
    List<SiteAccount> findByCompanyIdOrderByUpdatedAtDesc(Long companyId);
    List<SiteAccount> findByCompanyIdAndStatusOrderByUpdatedAtDesc(Long companyId, SiteStatus status);
    Optional<SiteAccount> findByIdAndCompanyId(Long id, Long companyId);
    long countByCompanyId(Long companyId);
    void deleteByCompanyId(Long companyId);
}
