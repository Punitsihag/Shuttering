package com.shuttering.app.repository;

import com.shuttering.app.entity.CompanyStatus;
import com.shuttering.app.entity.ShutteringCompany;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ShutteringCompanyRepository extends JpaRepository<ShutteringCompany, Long> {
    Optional<ShutteringCompany> findByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCase(String email);
    List<ShutteringCompany> findAllByOrderByCreatedAtDesc();
    long countByStatus(CompanyStatus status);
}
