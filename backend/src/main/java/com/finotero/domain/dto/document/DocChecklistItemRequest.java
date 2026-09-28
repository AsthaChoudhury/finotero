package com.finotero.domain.dto.document;

import jakarta.validation.constraints.NotBlank;

// scope: CUSTOMER (default when null) needs an entityType; LENDER must not
// have one. Checked in DocChecklistItemServiceImpl.
public record DocChecklistItemRequest(
        String entityType,
        String category,
        @NotBlank String docName,
        Integer sortOrder,
        Boolean isRequired,
        Boolean isActive,
        String scope) {
}
