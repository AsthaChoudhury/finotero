package com.finotero.domain.service;

import com.finotero.domain.dto.document.CompanyDocumentRequest;
import com.finotero.domain.dto.document.CompanyDocumentResponse;

import java.util.List;
import java.util.UUID;

public interface CompanyDocumentService {

    List<CompanyDocumentResponse> getDocumentsForCompany(UUID companyId, UUID orgId);

    // Every company's document records in the org (companies not soft-deleted).
    List<CompanyDocumentResponse> getDocumentsForOrganization(UUID orgId);

    CompanyDocumentResponse upsertDocument(UUID companyId, UUID checklistItemId, CompanyDocumentRequest request,
            UUID orgId, UUID userId);
}
