package com.finotero.domain.service;

import com.finotero.domain.dto.financialyear.FinancialYearRequest;
import com.finotero.domain.dto.financialyear.FinancialYearResponse;

import java.util.List;
import java.util.UUID;

/** A customer's yearly figures. Every change returns all of the customer's years. */
public interface FinancialYearService {
    List<FinancialYearResponse> getYears(UUID companyId, UUID orgId, UUID userId, boolean isAdmin);

    List<FinancialYearResponse> addYear(UUID companyId, FinancialYearRequest request, UUID orgId, UUID userId,
            boolean isAdmin);

    List<FinancialYearResponse> updateYear(UUID companyId, UUID yearId, FinancialYearRequest request, UUID orgId,
            UUID userId, boolean isAdmin);

    List<FinancialYearResponse> deleteYear(UUID companyId, UUID yearId, UUID orgId, UUID userId, boolean isAdmin);
}
