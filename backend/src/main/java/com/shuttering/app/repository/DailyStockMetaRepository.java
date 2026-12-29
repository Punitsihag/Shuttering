package com.shuttering.app.repository;

import com.shuttering.app.entity.DailyStockMeta;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Optional;

public interface DailyStockMetaRepository extends JpaRepository<DailyStockMeta, Long> {
    Optional<DailyStockMeta> findByCompanyIdAndStockDate(Long companyId, LocalDate stockDate);
    Optional<DailyStockMeta> findTopByCompanyIdAndStockDateBeforeOrderByStockDateDesc(Long companyId, LocalDate stockDate);
    void deleteByCompanyIdAndStockDate(Long companyId, LocalDate stockDate);
    void deleteByCompanyId(Long companyId);
}
