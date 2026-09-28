package com.finotero.domain.controller;

import com.finotero.domain.dto.*;
import com.finotero.domain.dto.application.*;
import com.finotero.domain.enums.ApplicationStatus;
import com.finotero.domain.enums.UserRole;
import com.finotero.domain.security.UserPrincipal;
import com.finotero.domain.service.ApplicationService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping({ "/api/v1/applications", "/api/applications" }) // unversioned path kept for older clients
public class ApplicationController {

    private final ApplicationService applicationService;

    public ApplicationController(ApplicationService applicationService) {
        this.applicationService = applicationService;
    }

    @GetMapping
    public ResponseEntity<Page<ApplicationResponseDto>> getApplications(
            @RequestParam(required = false) ApplicationStatus status,
            Pageable pageable,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(applicationService.getApplications(principal.getOrganizationId(), status, pageable,
                principal.getId(), isAdmin(principal)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApplicationResponseDto> getApplicationById(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(applicationService.getApplicationById(id, principal.getOrganizationId(),
                principal.getId(), isAdmin(principal)));
    }

    @PostMapping
    public ResponseEntity<ApplicationResponseDto> createApplication(
            @Valid @RequestBody CreateApplicationRequestDto dto,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(applicationService.createApplication(dto, principal.getOrganizationId(), principal.getId(),
                        isAdmin(principal)));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApplicationResponseDto> updateApplication(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateApplicationRequestDto dto,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity
                .ok(applicationService.updateApplication(id, dto, principal.getOrganizationId(), principal.getId(),
                        isAdmin(principal)));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<ApplicationResponseDto> changeStatus(
            @PathVariable UUID id,
            @Valid @RequestBody ChangeApplicationStatusRequestDto dto,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity
                .ok(applicationService.changeStatus(id, dto, principal.getOrganizationId(), principal.getId(),
                        isAdmin(principal)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteApplication(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserPrincipal principal) {
        applicationService.deleteApplication(id, principal.getOrganizationId(), principal.getId(),
                isAdmin(principal));
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/history")
    public ResponseEntity<List<StageHistoryResponseDto>> getStageHistory(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(applicationService.getStageHistory(id, principal.getOrganizationId(),
                principal.getId(), isAdmin(principal)));
    }

    private boolean isAdmin(UserPrincipal principal) {
        return principal.getRole() == UserRole.ADMIN;
    }
}
