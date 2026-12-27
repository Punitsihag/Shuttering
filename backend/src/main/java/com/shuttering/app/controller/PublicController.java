package com.shuttering.app.controller;

import com.shuttering.app.dto.Dtos.PublicBrandingDto;
import com.shuttering.app.entity.CompanyStatus;
import com.shuttering.app.entity.PlatformBranding;
import com.shuttering.app.repository.PlatformBrandingRepository;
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
    private final PlatformBrandingRepository brandingRepository;

    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> stats() {
        long activeCompanies = companyRepository.countByStatus(CompanyStatus.ACTIVE);
        return ResponseEntity.ok(Map.of(
                "status", "UP",
                "activeCompanies", activeCompanies,
                "displayUsersCount", 6004 + activeCompanies
        ));
    }

    @GetMapping("/branding")
    public ResponseEntity<PublicBrandingDto> branding() {
        PlatformBranding b = brandingRepository.findFirstByOrderByIdAsc().orElse(null);
        return ResponseEntity.ok(new PublicBrandingDto(
                b != null && b.getBrandName() != null ? b.getBrandName() : PlatformBranding.DEFAULT_BRAND_NAME,
                b != null && b.getLogoUrl() != null ? b.getLogoUrl() : "",
                b != null && b.getWhatsappNumber() != null ? b.getWhatsappNumber() : PlatformBranding.DEFAULT_WHATSAPP,
                b != null && b.getPhoneDisplay() != null ? b.getPhoneDisplay() : PlatformBranding.DEFAULT_PHONE_DISPLAY,
                b != null && b.getSupportEmail() != null ? b.getSupportEmail() : PlatformBranding.DEFAULT_SUPPORT_EMAIL,
                b != null && b.getGrievanceEmail() != null ? b.getGrievanceEmail() : PlatformBranding.DEFAULT_GRIEVANCE_EMAIL,
                b != null && b.getCompanyAddress() != null ? b.getCompanyAddress() : PlatformBranding.DEFAULT_ADDRESS,
                b != null && b.getTagline() != null ? b.getTagline() : PlatformBranding.DEFAULT_TAGLINE,
                b != null && b.getPlayStoreUrl() != null ? b.getPlayStoreUrl() : PlatformBranding.DEFAULT_PLAY_STORE,
                b != null && b.getAppStoreUrl() != null ? b.getAppStoreUrl() : PlatformBranding.DEFAULT_APP_STORE
        ));
    }
}
