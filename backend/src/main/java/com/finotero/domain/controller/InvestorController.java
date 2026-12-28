package com.finotero.domain.controller;

import com.finotero.domain.dto.ApiResponse;
import com.finotero.domain.dto.investor.InvestorRequest;
import com.finotero.domain.dto.investor.InvestorResponse;
import com.finotero.domain.security.UserPrincipal;
import com.finotero.domain.service.InvestorService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/investors")
public class InvestorController {

    private final InvestorService investorService;

    public InvestorController(InvestorService investorService) {
        this.investorService = investorService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<InvestorResponse>>> getInvestors(
            @AuthenticationPrincipal UserPrincipal user) {
        return ResponseEntity.ok(ApiResponse.success(investorService.getInvestors(user.getOrganizationId()),
                "Investors retrieved successfully"));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<InvestorResponse>> addInvestor(
            @Valid @RequestBody InvestorRequest request,
            @AuthenticationPrincipal UserPrincipal user) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
                investorService.addInvestor(request, user.getOrganizationId(), user.getId()), "Investor added"));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<InvestorResponse>> updateInvestor(
            @PathVariable UUID id,
            @Valid @RequestBody InvestorRequest request,
            @AuthenticationPrincipal UserPrincipal user) {
        return ResponseEntity.ok(ApiResponse.success(
                investorService.updateInvestor(id, request, user.getOrganizationId(), user.getId()),
                "Investor updated"));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> deleteInvestor(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserPrincipal user) {
        investorService.deleteInvestor(id, user.getOrganizationId(), user.getId());
        return ResponseEntity.ok(ApiResponse.success(null, "Investor removed"));
    }
}
