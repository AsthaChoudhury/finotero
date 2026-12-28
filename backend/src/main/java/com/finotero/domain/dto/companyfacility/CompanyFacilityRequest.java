package com.finotero.domain.dto.companyfacility;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Amounts are in crore; the rate is percent a year. */
public record CompanyFacilityRequest(
        @NotBlank(message = "Lender is required") @Size(max = 120) String lender,
        @Size(max = 80) String type,
        @PositiveOrZero @Digits(integer = 10, fraction = 4) BigDecimal sanctioned,
        @PositiveOrZero @Digits(integer = 10, fraction = 4) BigDecimal outstanding,
        @PositiveOrZero @Digits(integer = 10, fraction = 4) BigDecimal emi,
        @PositiveOrZero @DecimalMax("100") @Digits(integer = 3, fraction = 2) BigDecimal rate,
        @Min(1) @Max(600) Integer tenorMonths,
        LocalDate maturityDate,
        @Size(max = 300) String security) {
}
