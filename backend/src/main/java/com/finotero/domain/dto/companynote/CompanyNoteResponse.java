package com.finotero.domain.dto.companynote;

import java.time.OffsetDateTime;
import java.util.UUID;

public record CompanyNoteResponse(
        UUID id,
        String text,
        boolean pinned,
        String authorName,
        OffsetDateTime createdAt,
        boolean canDelete) {
}
