package com.shuttering.app.repository;

import com.shuttering.app.entity.PaymentRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface PaymentRecordRepository extends JpaRepository<PaymentRecord, Long> {
    List<PaymentRecord> findByCompanyIdOrderByCreatedAtDesc(Long companyId);
    List<PaymentRecord> findByCompanyIdAndPaymentDateOrderByCreatedAtDesc(Long companyId, LocalDate date);
    long countByCompanyId(Long companyId);
    void deleteByCompanyId(Long companyId);
}
