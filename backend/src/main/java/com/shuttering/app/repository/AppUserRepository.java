package com.shuttering.app.repository;

import com.shuttering.app.entity.AppUser;
import com.shuttering.app.entity.Role;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AppUserRepository extends JpaRepository<AppUser, Long> {
    Optional<AppUser> findByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCase(String email);
    List<AppUser> findByRole(Role role);
    Optional<AppUser> findByStaffUserId(Long staffUserId);
    void deleteByStaffUserId(Long staffUserId);
    void deleteByCompanyId(Long companyId);
}
