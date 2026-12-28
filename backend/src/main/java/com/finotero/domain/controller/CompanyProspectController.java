package com.finotero.domain.controller;

import com.finotero.domain.dto.companyprospect.CompanyProspectRequest;
import com.finotero.domain.dto.companyprospect.CompanyProspectResponse;
import com.finotero.domain.dto.ApiResponse;
import com.finotero.domain.security.UserPrincipal;
import com.finotero.domain.enums.UserRole;
import com.finotero.domain.service.CompanyProspectService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/companies/{companyId}/prospects")
public class CompanyProspectController {

    private final CompanyProspectService prospectService;

    public CompanyProspectController(CompanyProspectService prospectService) {
        this.prospectService = prospectService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<CompanyProspectResponse>>> getProspects(
            @PathVariable UUID companyId,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.ok(ApiResponse.success(prospectService.getProspects(companyId,
                currentUser.getOrganizationId(), currentUser.getId(), isAdmin(currentUser)),
                "Prospects retrieved successfully"));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<List<CompanyProspectResponse>>> addProspect(
            @PathVariable UUID companyId,
            @Valid @RequestBody CompanyProspectRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(prospectService.addProspect(companyId,
                request, currentUser.getOrganizationId(), currentUser.getId(), isAdmin(currentUser)),
                "Prospect added"));
    }

    @PutMapping("/{prospectId}")
    public ResponseEntity<ApiResponse<List<CompanyProspectResponse>>> updateProspect(
            @PathVariable UUID companyId,
            @PathVariable UUID prospectId,
            @Valid @RequestBody CompanyProspectRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.ok(ApiResponse.success(prospectService.updateProspect(companyId, prospectId, request,
                currentUser.getOrganizationId(), currentUser.getId(), isAdmin(currentUser)), "Prospect updated"));
    }

    @DeleteMapping("/{prospectId}")
    public ResponseEntity<ApiResponse<List<CompanyProspectResponse>>> deleteProspect(
            @PathVariable UUID companyId,
            @PathVariable UUID prospectId,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.ok(ApiResponse.success(prospectService.deleteProspect(companyId, prospectId,
                currentUser.getOrganizationId(), currentUser.getId(), isAdmin(currentUser)), "Prospect removed"));
    }

    private static boolean isAdmin(UserPrincipal user) {
        return user.getRole() == UserRole.ADMIN;
    }
}
