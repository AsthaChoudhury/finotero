package com.finotero.domain.dto.document;

public record CompanyDocumentRequest(
        String status,
        String source,
        String driveFileId,
        String driveFileUrl) {
}
