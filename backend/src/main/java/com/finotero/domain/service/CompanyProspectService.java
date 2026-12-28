package com.finotero.domain.service;

import com.finotero.domain.dto.companyprospect.CompanyProspectRequest;
import com.finotero.domain.dto.companyprospect.CompanyProspectResponse;

import java.util.List;
import java.util.UUID;

/** Possible lenders, investors and buyers for a customer. Every change returns the customer's whole list. */
public interface CompanyProspectService {
    List<CompanyProspectResponse> getProspects(UUID companyId, UUID orgId, UUID userId, boolean isAdmin);

    List<CompanyProspectResponse> addProspect(UUID companyId, CompanyProspectRequest request, UUID orgId, UUID userId,
            boolean isAdmin);

    List<CompanyProspectResponse> updateProspect(UUID companyId, UUID prospectId, CompanyProspectRequest request,
            UUID orgId, UUID userId, boolean isAdmin);

    List<CompanyProspectResponse> deleteProspect(UUID companyId, UUID prospectId, UUID orgId, UUID userId,
            boolean isAdmin);
}
