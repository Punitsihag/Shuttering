package com.shuttering.app.repository;

import com.shuttering.app.entity.SupervisorParcha;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SupervisorParchaRepository extends JpaRepository<SupervisorParcha, Long> {
    List<SupervisorParcha> findByCompanyIdOrderByParchaDateDescIdDesc(Long companyId);
    List<SupervisorParcha> findByCompanyIdAndDeletedFalseOrderByParchaDateDescIdDesc(Long companyId);
    List<SupervisorParcha> findByCompanyIdAndDeletedTrueOrderByDeletedAtDescIdDesc(Long companyId);
    Optional<SupervisorParcha> findByIdAndCompanyId(Long id, Long companyId);
    void deleteByCompanyId(Long companyId);
}
