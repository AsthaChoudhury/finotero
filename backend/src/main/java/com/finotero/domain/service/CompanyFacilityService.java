package com.finotero.domain.service;

import com.finotero.domain.dto.companyfacility.CompanyFacilityRequest;
import com.finotero.domain.dto.companyfacility.CompanyFacilityResponse;

import java.util.List;
import java.util.UUID;

/** Loans a customer already has. Every change returns the customer's whole list. */
public interface CompanyFacilityService {
    List<CompanyFacilityResponse> getFacilities(UUID companyId, UUID orgId, UUID userId, boolean isAdmin);

    List<CompanyFacilityResponse> addFacility(UUID companyId, CompanyFacilityRequest request, UUID orgId, UUID userId,
            boolean isAdmin);

    List<CompanyFacilityResponse> updateFacility(UUID companyId, UUID facilityId, CompanyFacilityRequest request,
            UUID orgId, UUID userId, boolean isAdmin);

    List<CompanyFacilityResponse> deleteFacility(UUID companyId, UUID facilityId, UUID orgId, UUID userId,
            boolean isAdmin);
}
