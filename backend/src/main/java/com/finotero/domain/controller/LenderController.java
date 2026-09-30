package com.finotero.domain.controller;

import com.finotero.domain.dto.ApiResponse;
import com.finotero.domain.dto.lender.LenderContactRequest;
import com.finotero.domain.dto.lender.LenderRequest;
import com.finotero.domain.dto.lender.LenderResponse;
import com.finotero.domain.security.UserPrincipal;
import com.finotero.domain.service.LenderService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

// Empanelment agreement status and payout terms directly affect commission
// economics — reading the lender list/detail is fine for any agent (they
// need to pick a lender for a deal), but editing those terms is admin-only.
// The frontend doesn't restrict this yet (LenderDetail.tsx's fields are
// all editable regardless of role) — same "decorative-only" gap flagged
// for Customer/Deal visibility earlier, closed here server-side first.
@RestController
@RequestMapping("/api/v1/lenders")
public class LenderController {

    private final LenderService lenderService;

    public LenderController(LenderService lenderService) {
        this.lenderService = lenderService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<LenderResponse>>> getAllLenders(
            @AuthenticationPrincipal UserPrincipal currentUser) {
        List<LenderResponse> lenders = lenderService.getAllLenders(currentUser.getOrganizationId());
        return ResponseEntity.ok(ApiResponse.success(lenders, "Lenders retrieved successfully"));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<LenderResponse>> getLenderById(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        LenderResponse lender = lenderService.getLenderById(id, currentUser.getOrganizationId());
        return ResponseEntity.ok(ApiResponse.success(lender, "Lender retrieved successfully"));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<LenderResponse>> createLender(
            @Valid @RequestBody LenderRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        LenderResponse lender = lenderService.createLender(request, currentUser.getOrganizationId(),
                currentUser.getId());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(lender, "Lender created successfully"));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<LenderResponse>> updateLender(
            @PathVariable UUID id,
            @Valid @RequestBody LenderRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        LenderResponse lender = lenderService.updateLender(id, request, currentUser.getOrganizationId(),
                currentUser.getId());
        return ResponseEntity.ok(ApiResponse.success(lender, "Lender updated successfully"));
    }

    // Contact details only — open to agents (see LenderContactRequest).
    @PatchMapping("/{id}/contact")
    public ResponseEntity<ApiResponse<LenderResponse>> updateContact(
            @PathVariable UUID id,
            @Valid @RequestBody LenderContactRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        LenderResponse lender = lenderService.updateContact(id, request, currentUser.getOrganizationId(),
                currentUser.getId());
        return ResponseEntity.ok(ApiResponse.success(lender, "Contact saved"));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> deleteLender(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        lenderService.softDeleteLender(id, currentUser.getOrganizationId(), currentUser.getId());
        return ResponseEntity.ok(ApiResponse.success(null, "Lender deleted successfully"));
    }
}
