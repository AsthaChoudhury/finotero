package com.finotero.domain.controller;

import com.finotero.domain.dto.companyfacility.CompanyFacilityRequest;
import com.finotero.domain.dto.companyfacility.CompanyFacilityResponse;
import com.finotero.domain.dto.ApiResponse;
import com.finotero.domain.security.UserPrincipal;
import com.finotero.domain.enums.UserRole;
import com.finotero.domain.service.CompanyFacilityService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/companies/{companyId}/facilities")
public class CompanyFacilityController {

    private final CompanyFacilityService facilityService;

    public CompanyFacilityController(CompanyFacilityService facilityService) {
        this.facilityService = facilityService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<CompanyFacilityResponse>>> getFacilities(
            @PathVariable UUID companyId,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.ok(ApiResponse.success(facilityService.getFacilities(companyId,
                currentUser.getOrganizationId(), currentUser.getId(), isAdmin(currentUser)),
                "Facilities retrieved successfully"));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<List<CompanyFacilityResponse>>> addFacility(
            @PathVariable UUID companyId,
            @Valid @RequestBody CompanyFacilityRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(facilityService.addFacility(companyId,
                request, currentUser.getOrganizationId(), currentUser.getId(), isAdmin(currentUser)),
                "Facility added"));
    }

    @PutMapping("/{facilityId}")
    public ResponseEntity<ApiResponse<List<CompanyFacilityResponse>>> updateFacility(
            @PathVariable UUID companyId,
            @PathVariable UUID facilityId,
            @Valid @RequestBody CompanyFacilityRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.ok(ApiResponse.success(facilityService.updateFacility(companyId, facilityId, request,
                currentUser.getOrganizationId(), currentUser.getId(), isAdmin(currentUser)), "Facility updated"));
    }

    @DeleteMapping("/{facilityId}")
    public ResponseEntity<ApiResponse<List<CompanyFacilityResponse>>> deleteFacility(
            @PathVariable UUID companyId,
            @PathVariable UUID facilityId,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.ok(ApiResponse.success(facilityService.deleteFacility(companyId, facilityId,
                currentUser.getOrganizationId(), currentUser.getId(), isAdmin(currentUser)), "Facility removed"));
    }

    private static boolean isAdmin(UserPrincipal user) {
        return user.getRole() == UserRole.ADMIN;
    }
}
