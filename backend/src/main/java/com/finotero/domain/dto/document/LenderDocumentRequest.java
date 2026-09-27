package com.finotero.domain.dto.document;

public record LenderDocumentRequest(
        String status,
        String source,
        String driveFileId,
        String driveFileUrl) {
}
