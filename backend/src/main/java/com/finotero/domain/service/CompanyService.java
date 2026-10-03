package com.finotero.domain.service;

import com.finotero.domain.dto.company.CompanyRequest;
import com.finotero.domain.dto.company.CompanyResponse;

import java.util.List;
import java.util.UUID;

public interface CompanyService {
    List<CompanyResponse> getAllCompanies(UUID orgId);

    CompanyResponse getCompanyById(UUID id, UUID orgId);

    CompanyResponse createCompany(CompanyRequest request, UUID orgId, UUID userId);

    // Agents may only edit a customer they hold a live deal for.
    CompanyResponse updateCompany(UUID id, CompanyRequest request, UUID orgId, UUID userId, boolean isAdmin);

    void softDeleteCompany(UUID id, UUID orgId, UUID userId);
}
