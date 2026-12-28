package com.finotero.domain.dto.companyfacility;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public record CompanyFacilityResponse(UUID id, String lender, String type, BigDecimal sanctioned,
        BigDecimal outstanding, BigDecimal emi, BigDecimal rate, Integer tenorMonths, LocalDate maturityDate,
        String security) {
}
