package com.finotero.domain.controller;

import com.finotero.domain.dto.ApiResponse;
import com.finotero.domain.dto.lenderpolicy.LenderEvidence;
import com.finotero.domain.dto.lenderpolicy.LenderPolicyRequest;
import com.finotero.domain.dto.lenderpolicy.LenderPolicyResponse;
import com.finotero.domain.enums.UserRole;
import com.finotero.domain.security.UserPrincipal;
import com.finotero.domain.service.LenderPolicyService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class LenderPolicyController {

    private final LenderPolicyService policyService;

    public LenderPolicyController(LenderPolicyService policyService) {
        this.policyService = policyService;
    }

    @GetMapping("/lender-policies")
    public ResponseEntity<ApiResponse<List<LenderPolicyResponse>>> getPolicies(
            @AuthenticationPrincipal UserPrincipal user) {
        return ResponseEntity.ok(ApiResponse.success(policyService.getPolicies(user.getOrganizationId()),
                "Lender policies retrieved successfully"));
    }

    @PostMapping("/lender-policies")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<LenderPolicyResponse>> addPolicy(
            @Valid @RequestBody LenderPolicyRequest request,
            @AuthenticationPrincipal UserPrincipal user) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
                policyService.addPolicy(request, user.getOrganizationId(), user.getId()), "Lender policy added"));
    }

    @PutMapping("/lender-policies/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<LenderPolicyResponse>> updatePolicy(
            @PathVariable UUID id,
            @Valid @RequestBody LenderPolicyRequest request,
            @AuthenticationPrincipal UserPrincipal user) {
        return ResponseEntity.ok(ApiResponse.success(
                policyService.updatePolicy(id, request, user.getOrganizationId(), user.getId()),
                "Lender policy updated"));
    }

    @DeleteMapping("/lender-policies/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> deletePolicy(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserPrincipal user) {
        policyService.deletePolicy(id, user.getOrganizationId(), user.getId());
        return ResponseEntity.ok(ApiResponse.success(null, "Lender policy removed"));
    }

    @GetMapping("/companies/{companyId}/lender-evidence")
    public ResponseEntity<ApiResponse<List<LenderEvidence>>> getEvidence(
            @PathVariable UUID companyId,
            @AuthenticationPrincipal UserPrincipal user) {
        return ResponseEntity.ok(ApiResponse.success(policyService.getEvidence(companyId, user.getOrganizationId(),
                user.getId(), user.getRole() == UserRole.ADMIN), "Lender evidence retrieved successfully"));
    }
}
