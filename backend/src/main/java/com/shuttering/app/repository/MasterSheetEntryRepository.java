package com.shuttering.app.repository;

import com.shuttering.app.entity.MasterSheetEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface MasterSheetEntryRepository extends JpaRepository<MasterSheetEntry, Long> {
    Optional<MasterSheetEntry> findByIdAndCompanyId(Long id, Long companyId);
    List<MasterSheetEntry> findByCompanyIdOrderByIdDesc(Long companyId);
    List<MasterSheetEntry> findByCompanyIdAndSheetMonthOrderBySectionAscSortOrderAscIdAsc(Long companyId, String sheetMonth);
    List<MasterSheetEntry> findByCompanyIdAndSheetMonthAndSectionOrderBySortOrderAscIdAsc(Long companyId, String sheetMonth, String section);
    Optional<MasterSheetEntry> findFirstByCompanyIdAndSheetMonthAndSectionAndChallanNumberIgnoreCase(
            Long companyId, String sheetMonth, String section, String challanNumber);
    Optional<MasterSheetEntry> findFirstByCompanyIdAndSectionAndExtraRefIgnoreCase(
            Long companyId, String section, String extraRef);
    long countByCompanyIdAndSheetMonth(Long companyId, String sheetMonth);
    void deleteByCompanyIdAndSheetMonth(Long companyId, String sheetMonth);
    void deleteByCompanyIdAndSheetMonthAndSection(Long companyId, String sheetMonth, String section);
    void deleteByCompanyId(Long companyId);

    @Query("SELECT DISTINCT m.sheetMonth FROM MasterSheetEntry m WHERE m.company.id = :companyId ORDER BY m.sheetMonth DESC")
    List<String> findDistinctMonthsByCompanyId(@Param("companyId") Long companyId);
}
