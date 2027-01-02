package com.shuttering.app.repository;

import com.shuttering.app.entity.SupervisorName;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SupervisorNameRepository extends JpaRepository<SupervisorName, Long> {
    List<SupervisorName> findByCompanyIdOrderByNameAsc(Long companyId);
    Optional<SupervisorName> findByIdAndCompanyId(Long id, Long companyId);
    Optional<SupervisorName> findByCompanyIdAndNameIgnoreCase(Long companyId, String name);
    long countByCompanyId(Long companyId);
}
