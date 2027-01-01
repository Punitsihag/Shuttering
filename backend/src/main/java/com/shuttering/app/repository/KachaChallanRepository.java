package com.shuttering.app.repository;

import com.shuttering.app.entity.KachaChallan;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface KachaChallanRepository extends JpaRepository<KachaChallan, Long> {
    List<KachaChallan> findByCompanyIdOrderByCreatedAtDesc(Long companyId);
    List<KachaChallan> findByCompanyIdAndTypeOrderByCreatedAtDesc(Long companyId, String type);
    Optional<KachaChallan> findByIdAndCompanyId(Long id, Long companyId);
    void deleteByCompanyIdAndChallanNumberAndType(Long companyId, String challanNumber, String type);
    void deleteByCompanyIdAndType(Long companyId, String type);
    void deleteByCompanyId(Long companyId);
}
