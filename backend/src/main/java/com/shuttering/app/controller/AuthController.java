package com.shuttering.app.controller;

import com.shuttering.app.dto.Dtos.*;
import com.shuttering.app.entity.AppUser;
import com.shuttering.app.service.AuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@RequestBody LoginRequest req) {
        return ResponseEntity.ok(authService.login(req));
    }

    @PostMapping("/signup")
    public ResponseEntity<AuthResponse> signup(@RequestBody CompanySignupRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.signupCompany(req));
    }

    @GetMapping("/me")
    public ResponseEntity<UserProfileDto> me(@AuthenticationPrincipal AppUser user) {
        return ResponseEntity.ok(authService.toProfileDto(user));
    }

    @RequestMapping(value = "/change-password", method = {RequestMethod.POST, RequestMethod.PUT})
    public ResponseEntity<Map<String, String>> changePassword(
            @AuthenticationPrincipal AppUser user,
            @RequestBody ChangePasswordRequest req) {
        authService.changePassword(user, req);
        return ResponseEntity.ok(Map.of("message", "Password updated successfully."));
    }
}
