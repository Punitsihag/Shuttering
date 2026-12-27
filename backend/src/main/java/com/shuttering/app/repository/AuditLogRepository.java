package com.shuttering.app.repository;

import com.shuttering.app.entity.AuditLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {
    List<AuditLog> findTop200ByOrderByCreatedAtDesc();
    List<AuditLog> findTop200ByCompanyIdOrderByCreatedAtDesc(Long companyId);
    void deleteByCompanyId(Long companyId);
}
