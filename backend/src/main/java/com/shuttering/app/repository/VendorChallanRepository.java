package com.shuttering.app.repository;

import com.shuttering.app.entity.VendorChallan;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface VendorChallanRepository extends JpaRepository<VendorChallan, Long> {
    Optional<VendorChallan> findByIdAndCompanyId(Long id, Long companyId);
    List<VendorChallan> findByCompanyIdOrderByCreatedAtDesc(Long companyId);
    List<VendorChallan> findByCompanyIdAndChallanTypeOrderByCreatedAtDesc(Long companyId, String challanType);
    List<VendorChallan> findByCompanyIdAndInventoryItemId(Long companyId, Long inventoryItemId);
    void deleteByCompanyIdAndInventoryItemId(Long companyId, Long inventoryItemId);
    void deleteByCompanyId(Long companyId);
}
