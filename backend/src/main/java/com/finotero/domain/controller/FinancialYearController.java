package com.finotero.domain.controller;

import com.finotero.domain.dto.financialyear.FinancialYearRequest;
import com.finotero.domain.dto.financialyear.FinancialYearResponse;
import com.finotero.domain.dto.ApiResponse;
import com.finotero.domain.security.UserPrincipal;
import com.finotero.domain.enums.UserRole;
import com.finotero.domain.service.FinancialYearService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/companies/{companyId}/financials")
public class FinancialYearController {

    private final FinancialYearService yearService;

    public FinancialYearController(FinancialYearService yearService) {
        this.yearService = yearService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<FinancialYearResponse>>> getYears(
            @PathVariable UUID companyId,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.ok(ApiResponse.success(yearService.getYears(companyId,
                currentUser.getOrganizationId(), currentUser.getId(), isAdmin(currentUser)),
                "Financial years retrieved successfully"));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<List<FinancialYearResponse>>> addYear(
            @PathVariable UUID companyId,
            @Valid @RequestBody FinancialYearRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(yearService.addYear(companyId,
                request, currentUser.getOrganizationId(), currentUser.getId(), isAdmin(currentUser)),
                "Financial year added"));
    }

    @PutMapping("/{yearId}")
    public ResponseEntity<ApiResponse<List<FinancialYearResponse>>> updateYear(
            @PathVariable UUID companyId,
            @PathVariable UUID yearId,
            @Valid @RequestBody FinancialYearRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.ok(ApiResponse.success(yearService.updateYear(companyId, yearId, request,
                currentUser.getOrganizationId(), currentUser.getId(), isAdmin(currentUser)), "Financial year updated"));
    }

    @DeleteMapping("/{yearId}")
    public ResponseEntity<ApiResponse<List<FinancialYearResponse>>> deleteYear(
            @PathVariable UUID companyId,
            @PathVariable UUID yearId,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.ok(ApiResponse.success(yearService.deleteYear(companyId, yearId,
                currentUser.getOrganizationId(), currentUser.getId(), isAdmin(currentUser)), "Financial year removed"));
    }

    private static boolean isAdmin(UserPrincipal user) {
        return user.getRole() == UserRole.ADMIN;
    }
}
