package com.shuttering.app.repository;

import com.shuttering.app.entity.SecurityGateEntry;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SecurityGateEntryRepository extends JpaRepository<SecurityGateEntry, Long> {
    List<SecurityGateEntry> findByCompanyIdOrderByEntryDateDescIdDesc(Long companyId);
    Optional<SecurityGateEntry> findByIdAndCompanyId(Long id, Long companyId);
}
