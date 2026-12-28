package com.finotero.domain.controller;

import com.finotero.domain.dto.ApiResponse;
import com.finotero.domain.dto.companystar.CompanyStarOrderRequest;
import com.finotero.domain.enums.UserRole;
import com.finotero.domain.security.UserPrincipal;
import com.finotero.domain.service.CompanyStarService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/company-stars")
public class CompanyStarController {

    private final CompanyStarService companyStarService;

    public CompanyStarController(CompanyStarService companyStarService) {
        this.companyStarService = companyStarService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<UUID>>> getStars(@AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.ok(ApiResponse.success(companyStarService.getStars(currentUser.getOrganizationId(),
                currentUser.getId(), isAdmin(currentUser)), "Starred customers retrieved successfully"));
    }

    @PutMapping("/order")
    public ResponseEntity<ApiResponse<List<UUID>>> saveOrder(
            @Valid @RequestBody CompanyStarOrderRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.ok(ApiResponse.success(companyStarService.saveOrder(request.companyIds(),
                currentUser.getOrganizationId(), currentUser.getId(), isAdmin(currentUser)), "Order saved"));
    }

    @PutMapping("/{companyId}")
    public ResponseEntity<ApiResponse<List<UUID>>> star(
            @PathVariable UUID companyId,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.ok(ApiResponse.success(companyStarService.star(companyId,
                currentUser.getOrganizationId(), currentUser.getId(), isAdmin(currentUser)), "Customer starred"));
    }

    @DeleteMapping("/{companyId}")
    public ResponseEntity<ApiResponse<List<UUID>>> unstar(
            @PathVariable UUID companyId,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.ok(ApiResponse.success(companyStarService.unstar(companyId,
                currentUser.getOrganizationId(), currentUser.getId(), isAdmin(currentUser)), "Customer unstarred"));
    }

    private static boolean isAdmin(UserPrincipal user) {
        return user.getRole() == UserRole.ADMIN;
    }
}
