package com.finotero.domain.dto.lead;

import com.finotero.domain.enums.EntityType;
import jakarta.validation.constraints.NotNull;

// The one thing a lead doesn't carry that a Company requires.
public record ConvertLeadRequest(
        @NotNull(message = "Entity type is required") EntityType entityType) {
}
