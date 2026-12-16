package com.shuttering.app.repository;

import com.shuttering.app.entity.StaffUser;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface StaffUserRepository extends JpaRepository<StaffUser, Long> {
    List<StaffUser> findByCompanyIdOrderByCreatedAtDesc(Long companyId);
    Optional<StaffUser> findByIdAndCompanyId(Long id, Long companyId);
    void deleteByCompanyId(Long companyId);
}
