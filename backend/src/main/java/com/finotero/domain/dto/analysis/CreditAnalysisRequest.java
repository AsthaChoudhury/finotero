package com.finotero.domain.dto.analysis;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

// The parsed report, computed ratios and insights are produced client-side
// (lib/credit*.ts) and stored as-is.
public record CreditAnalysisRequest(
        @NotBlank(message = "Name is required") String name,
        UUID dealId,
        @NotNull JsonNode parsedData,
        JsonNode computed,
        JsonNode insights,
        @Min(0) Integer badCount,
        @Min(0) Integer warnCount) {
}
