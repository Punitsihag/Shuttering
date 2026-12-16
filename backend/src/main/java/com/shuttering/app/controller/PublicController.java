package com.shuttering.app.controller;

import com.shuttering.app.entity.CompanyStatus;
import com.shuttering.app.repository.ShutteringCompanyRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/public")
@RequiredArgsConstructor
public class PublicController {

    private final ShutteringCompanyRepository companyRepository;

    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> stats() {
        long activeCompanies = companyRepository.countByStatus(CompanyStatus.ACTIVE);
        return ResponseEntity.ok(Map.of(
                "status", "UP",
                "activeCompanies", activeCompanies,
                "displayUsersCount", 6004 + activeCompanies
        ));
    }
}
