package com.finotero.domain.dto.investor;

import com.finotero.domain.enums.InvestorKind;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.List;

/** Amounts are in crore. The version is the one the change was made on. It is not used when adding an investor. */
public record InvestorRequest(
        @NotBlank @Size(max = 80) String name,
        @NotNull InvestorKind kind,
        @DecimalMin("0") @Digits(integer = 7, fraction = 4) BigDecimal ticketMin,
        @DecimalMin(value = "0", inclusive = false) @Digits(integer = 7, fraction = 4) BigDecimal ticketMax,
        @NotNull @Size(max = 20) List<@NotNull String> industries,
        @Size(max = 120) String stages,
        @Size(max = 300) String notes,
        Long version) {
}
