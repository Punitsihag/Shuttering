package com.shuttering.app.repository;

import com.shuttering.app.entity.Party;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PartyRepository extends JpaRepository<Party, Long> {
    List<Party> findByCompanyIdOrderByCreatedAtDesc(Long companyId);
    Optional<Party> findByIdAndCompanyId(Long id, Long companyId);
    long countByCompanyId(Long companyId);
    void deleteByCompanyId(Long companyId);
}
