package com.finotero.domain.dto.document;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

// scope: CUSTOMER (default when null) needs an entityType; LENDER must not
// have one. Checked in DocChecklistItemServiceImpl.
public record DocChecklistItemRequest(
        String entityType,
        String category,
        @NotBlank String docName,
        Integer sortOrder,
        Boolean isRequired,
        Boolean isActive,
        String scope,
        // "pre" | "post" login; null keeps the current one (or the default for a new item)
        @Pattern(regexp = "pre|post", message = "Phase must be pre or post") String phase) {
}
