package com.finotero.domain.controller;

import com.finotero.domain.dto.ApiResponse;
import com.finotero.domain.dto.lenderplan.LenderPlanImportRequest;
import com.finotero.domain.dto.lenderplan.LenderPlanImportResponse;
import com.finotero.domain.dto.lenderplan.LenderPlanRequest;
import com.finotero.domain.dto.lenderplan.LenderPlanResponse;
import com.finotero.domain.dto.lenderplan.LenderPlanUpdateRequest;
import com.finotero.domain.security.UserPrincipal;
import com.finotero.domain.service.LenderPlanService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/lender-plans")
public class LenderPlanController {

    private final LenderPlanService lenderPlanService;

    public LenderPlanController(LenderPlanService lenderPlanService) {
        this.lenderPlanService = lenderPlanService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<LenderPlanResponse>>> getPlans(
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.ok(ApiResponse.success(lenderPlanService.getPlans(currentUser.getOrganizationId()),
                "Lender plans retrieved successfully"));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<LenderPlanResponse>> savePlan(
            @Valid @RequestBody LenderPlanRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        LenderPlanResponse plan = lenderPlanService.savePlan(request, currentUser.getOrganizationId(),
                currentUser.getId());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(plan, "Lender plan saved"));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<LenderPlanResponse>> updatePlan(
            @PathVariable UUID id,
            @Valid @RequestBody LenderPlanUpdateRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.ok(ApiResponse.success(
                lenderPlanService.updatePlan(id, request, currentUser.getOrganizationId()), "Lender plan updated"));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> deletePlan(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        lenderPlanService.deletePlan(id, currentUser.getOrganizationId());
        return ResponseEntity.ok(ApiResponse.success(null, "Lender plan removed"));
    }

    @PostMapping("/import")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<LenderPlanImportResponse>> importPlans(
            @Valid @RequestBody LenderPlanImportRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.ok(ApiResponse.success(lenderPlanService.importPlans(request,
                currentUser.getOrganizationId(), currentUser.getId()), "Lender plans imported"));
    }
}
