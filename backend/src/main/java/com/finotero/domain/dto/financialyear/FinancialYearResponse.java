package com.finotero.domain.dto.financialyear;

import com.finotero.domain.enums.FinancialBasis;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;

public record FinancialYearResponse(UUID id, int year, FinancialBasis basis, String source,
        Map<String, BigDecimal> figures, OffsetDateTime updatedAt) {
}
