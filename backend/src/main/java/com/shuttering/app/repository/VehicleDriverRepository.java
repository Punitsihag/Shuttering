package com.shuttering.app.repository;

import com.shuttering.app.entity.VehicleDriver;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface VehicleDriverRepository extends JpaRepository<VehicleDriver, Long> {
    List<VehicleDriver> findByCompanyIdOrderByUpdatedAtDesc(Long companyId);
    Optional<VehicleDriver> findByCompanyIdAndVehicleKey(Long companyId, String vehicleKey);
    Optional<VehicleDriver> findByIdAndCompanyId(Long id, Long companyId);
    void deleteByCompanyId(Long companyId);
}
