package com.finotero.domain.dto.financialyear;

import com.finotero.domain.enums.FinancialBasis;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.util.Map;

/** The year is the one it ends in. Amounts are in crore; the service checks each figure. */
public record FinancialYearRequest(
        @NotNull @Min(2000) @Max(2100) Integer year,
        @NotNull(message = "Say what the figures are based on") FinancialBasis basis,
        @Size(max = 200) String source,
        @NotEmpty(message = "Enter at least one figure") @Size(max = 100) Map<String, BigDecimal> figures) {
}
