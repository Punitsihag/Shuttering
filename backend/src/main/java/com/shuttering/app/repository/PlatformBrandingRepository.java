package com.shuttering.app.repository;

import com.shuttering.app.entity.PlatformBranding;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface PlatformBrandingRepository extends JpaRepository<PlatformBranding, Long> {
    Optional<PlatformBranding> findFirstByOrderByIdAsc();
}
