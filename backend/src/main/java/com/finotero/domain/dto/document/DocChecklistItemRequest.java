package com.finotero.domain.dto.document;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record DocChecklistItemRequest(
        @NotNull String entityType,
        String category,
        @NotBlank String docName,
        Integer sortOrder,
        Boolean isRequired,
        Boolean isActive) {
}
