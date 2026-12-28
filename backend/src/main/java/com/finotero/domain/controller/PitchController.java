package com.finotero.domain.controller;

import com.finotero.domain.dto.ApiResponse;
import com.finotero.domain.dto.pitch.Ask;
import com.finotero.domain.dto.pitch.Highlights;
import com.finotero.domain.dto.pitch.PitchResponse;
import com.finotero.domain.enums.UserRole;
import com.finotero.domain.security.UserPrincipal;
import com.finotero.domain.service.PitchService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/companies/{companyId}/pitch")
public class PitchController {

    private final PitchService pitchService;

    public PitchController(PitchService pitchService) {
        this.pitchService = pitchService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<PitchResponse>> getPitch(
            @PathVariable UUID companyId,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.ok(ApiResponse.success(pitchService.getPitch(companyId,
                currentUser.getOrganizationId(), currentUser.getId(), isAdmin(currentUser)),
                "One-pager details retrieved successfully"));
    }

    @PutMapping("/highlights")
    public ResponseEntity<ApiResponse<PitchResponse>> saveHighlights(
            @PathVariable UUID companyId,
            @Valid @RequestBody Highlights request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.ok(ApiResponse.success(pitchService.saveHighlights(companyId, request,
                currentUser.getOrganizationId(), currentUser.getId(), isAdmin(currentUser)), "Highlights saved"));
    }

    @PutMapping("/ask")
    public ResponseEntity<ApiResponse<PitchResponse>> saveAsk(
            @PathVariable UUID companyId,
            @Valid @RequestBody Ask request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.ok(ApiResponse.success(pitchService.saveAsk(companyId, request,
                currentUser.getOrganizationId(), currentUser.getId(), isAdmin(currentUser)), "Ask saved"));
    }

    private static boolean isAdmin(UserPrincipal user) {
        return user.getRole() == UserRole.ADMIN;
    }
}
