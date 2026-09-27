package com.finotero.domain.dto.document;

// Upsert: PUT against /companies/{companyId}/documents/{checklistItemId}
// creates the row on first write, updates it thereafter — there is no
// separate create-vs-update split since a "no document yet" state is
// just the absence of a row, not a row to edit.
public record CompanyDocumentRequest(
        String status,
        String source,
        String driveFileId,
        String driveFileUrl) {
}
