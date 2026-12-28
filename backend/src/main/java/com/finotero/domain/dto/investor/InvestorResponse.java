package com.finotero.domain.dto.investor;

import com.finotero.domain.enums.InvestorKind;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public record InvestorResponse(UUID id, String name, InvestorKind kind, BigDecimal ticketMin, BigDecimal ticketMax,
        List<String> industries, String stages, String notes, long version) {
}
