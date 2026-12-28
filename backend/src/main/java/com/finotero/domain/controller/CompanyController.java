package com.finotero.domain.controller;

import com.finotero.domain.dto.ApiResponse;
import com.finotero.domain.dto.company.BusinessTypeRequest;
import com.finotero.domain.dto.company.CompanyRequest;
import com.finotero.domain.dto.company.CompanyResponse;
import com.finotero.domain.dto.company.CreditProfileRequest;
import com.finotero.domain.dto.company.FormerNamesRequest;
import com.finotero.domain.dto.company.MergeCompanyRequest;
import com.finotero.domain.enums.UserRole;
import com.finotero.domain.security.UserPrincipal;
import com.finotero.domain.service.CompanyService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/companies")
public class CompanyController {

    private final CompanyService companyService;

    public CompanyController(CompanyService companyService) {
        this.companyService = companyService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<CompanyResponse>>> getAllCompanies(
            @AuthenticationPrincipal UserPrincipal currentUser) {
        List<CompanyResponse> companies = companyService.getAllCompanies(currentUser.getOrganizationId(),
                currentUser.getId(), currentUser.getRole() == UserRole.ADMIN);
        return ResponseEntity.ok(ApiResponse.success(companies, "Companies retrieved successfully"));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<CompanyResponse>> getCompanyById(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        CompanyResponse company = companyService.getCompanyById(id, currentUser.getOrganizationId(),
                currentUser.getId(), currentUser.getRole() == UserRole.ADMIN);
        return ResponseEntity.ok(ApiResponse.success(company, "Company retrieved successfully"));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<CompanyResponse>> createCompany(
            @Valid @RequestBody CompanyRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        CompanyResponse company = companyService.createCompany(request, currentUser.getOrganizationId(),
                currentUser.getId());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(company, "Company created successfully"));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<CompanyResponse>> updateCompany(
            @PathVariable UUID id,
            @Valid @RequestBody CompanyRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        CompanyResponse company = companyService.updateCompany(id, request, currentUser.getOrganizationId(),
                currentUser.getId(), currentUser.getRole() == UserRole.ADMIN);
        return ResponseEntity.ok(ApiResponse.success(company, "Company updated successfully"));
    }

    @PutMapping("/{id}/former-names")
    public ResponseEntity<ApiResponse<CompanyResponse>> setFormerNames(
            @PathVariable UUID id,
            @Valid @RequestBody FormerNamesRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        CompanyResponse company = companyService.setFormerNames(id, request.names(),
                currentUser.getOrganizationId(), currentUser.getId(), currentUser.getRole() == UserRole.ADMIN);
        return ResponseEntity.ok(ApiResponse.success(company, "Former names updated"));
    }

    @PutMapping("/{id}/business-type")
    public ResponseEntity<ApiResponse<CompanyResponse>> setBusinessType(
            @PathVariable UUID id,
            @RequestBody BusinessTypeRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        CompanyResponse company = companyService.setBusinessType(id, request.businessType(),
                currentUser.getOrganizationId(), currentUser.getId(), currentUser.getRole() == UserRole.ADMIN);
        return ResponseEntity.ok(ApiResponse.success(company, "Business type updated"));
    }

    /** The year established and the external rating. */
    @PutMapping("/{id}/credit-profile")
    public ResponseEntity<ApiResponse<CompanyResponse>> setCreditProfile(
            @PathVariable UUID id,
            @RequestBody CreditProfileRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        CompanyResponse company = companyService.setCreditProfile(id, request, currentUser.getOrganizationId(),
                currentUser.getId(), currentUser.getRole() == UserRole.ADMIN);
        return ResponseEntity.ok(ApiResponse.success(company, "Credit profile updated"));
    }

    /** Folds another customer into this one. */
    @PostMapping("/{id}/merge")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<CompanyResponse>> mergeCompany(
            @PathVariable UUID id,
            @Valid @RequestBody MergeCompanyRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        CompanyResponse company = companyService.mergeCompany(id, request.sourceId(),
                currentUser.getOrganizationId(), currentUser.getId());
        return ResponseEntity.ok(ApiResponse.success(company, "Customers merged"));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> deleteCompany(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        companyService.softDeleteCompany(id, currentUser.getOrganizationId(), currentUser.getId());
        return ResponseEntity.ok(ApiResponse.success(null, "Company deleted successfully"));
    }
}
