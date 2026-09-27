package com.finotero.domain.controller;

import com.finotero.domain.dto.ApiResponse;
import com.finotero.domain.dto.document.CompanyDocumentRequest;
import com.finotero.domain.dto.document.CompanyDocumentResponse;
import com.finotero.domain.security.UserPrincipal;
import com.finotero.domain.service.CompanyDocumentService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

// Unlike Lender/Product master data, collecting a company's KYC documents
// is routine agent work, not something that changes commission economics
// — so both reading and writing here are open to any authenticated org
// user, with no admin gate.
@RestController
@RequestMapping("/api/v1/companies/{companyId}/documents")
public class CompanyDocumentController {

    private final CompanyDocumentService companyDocumentService;

    public CompanyDocumentController(CompanyDocumentService companyDocumentService) {
        this.companyDocumentService = companyDocumentService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<CompanyDocumentResponse>>> getDocumentsForCompany(
            @PathVariable UUID companyId,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        List<CompanyDocumentResponse> documents = companyDocumentService.getDocumentsForCompany(companyId,
                currentUser.getOrganizationId());
        return ResponseEntity.ok(ApiResponse.success(documents, "Company documents retrieved successfully"));
    }

    @PutMapping("/{checklistItemId}")
    public ResponseEntity<ApiResponse<CompanyDocumentResponse>> upsertDocument(
            @PathVariable UUID companyId,
            @PathVariable UUID checklistItemId,
            @Valid @RequestBody CompanyDocumentRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        CompanyDocumentResponse document = companyDocumentService.upsertDocument(companyId, checklistItemId, request,
                currentUser.getOrganizationId(), currentUser.getId());
        return ResponseEntity.ok(ApiResponse.success(document, "Company document saved successfully"));
    }
}
