package com.finotero.domain.service;

import com.finotero.domain.dto.company.CompanyRequest;
import com.finotero.domain.dto.company.CompanyResponse;
import com.finotero.domain.dto.company.CreditProfileRequest;

import java.util.List;
import java.util.UUID;

public interface CompanyService {
    List<CompanyResponse> getAllCompanies(UUID orgId, UUID userId, boolean isAdmin);

    CompanyResponse getCompanyById(UUID id, UUID orgId, UUID userId, boolean isAdmin);

    CompanyResponse createCompany(CompanyRequest request, UUID orgId, UUID userId);

    CompanyResponse updateCompany(UUID id, CompanyRequest request, UUID orgId, UUID userId, boolean isAdmin);

    /** Replaces the customer's former names. */
    CompanyResponse setFormerNames(UUID id, List<String> names, UUID orgId, UUID userId, boolean isAdmin);

    /** Sets the kind of business, or clears it with null. */
    CompanyResponse setCreditProfile(UUID id, CreditProfileRequest request, UUID orgId, UUID userId, boolean isAdmin);

    CompanyResponse setBusinessType(UUID id, String businessType, UUID orgId, UUID userId, boolean isAdmin);

    /** Moves everything on the source customer to the target, then deletes the source. Returns the target. */
    CompanyResponse mergeCompany(UUID targetId, UUID sourceId, UUID orgId, UUID userId);

    void softDeleteCompany(UUID id, UUID orgId, UUID userId);
}
