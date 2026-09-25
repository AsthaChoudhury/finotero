package com.finotero.domain.controller;

import com.finotero.domain.dto.ApiResponse;
import com.finotero.domain.dto.auth.AuthResponse;
import com.finotero.domain.dto.auth.LoginRequest;
import com.finotero.domain.dto.auth.UserProfileResponse;
import com.finotero.domain.security.UserPrincipal;
import com.finotero.domain.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    public ResponseEntity<ApiResponse<AuthResponse>> login(
            @Valid @RequestBody LoginRequest loginRequest,
            HttpServletRequest request) {

        AuthResponse response = authService.login(loginRequest, request);
        return ResponseEntity.ok(ApiResponse.success(response, "Authentication successful"));
    }

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<UserProfileResponse>> getCurrentUser(
            @AuthenticationPrincipal UserPrincipal currentUser) {

        UserProfileResponse response = authService.getCurrentUserProfile(currentUser);
        return ResponseEntity.ok(ApiResponse.success(response, "User profile fetched successfully"));
    }
}