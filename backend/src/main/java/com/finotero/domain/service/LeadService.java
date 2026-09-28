package com.finotero.domain.service;

import com.finotero.domain.dto.lead.ConvertLeadRequest;
import com.finotero.domain.dto.lead.ConvertLeadResponse;
import com.finotero.domain.dto.lead.LeadRequest;
import com.finotero.domain.dto.lead.LeadResponse;

import java.util.List;
import java.util.UUID;

public interface LeadService {

    List<LeadResponse> getAllLeads(UUID orgId, UUID currentUserId, boolean isAdmin);

    LeadResponse getLeadById(UUID id, UUID orgId, UUID currentUserId, boolean isAdmin);

    LeadResponse createLead(LeadRequest request, UUID orgId, UUID userId);

    LeadResponse updateLead(UUID id, LeadRequest request, UUID orgId, UUID userId);

    void softDeleteLead(UUID id, UUID orgId, UUID userId);

    // Creates a Company and its first Deal from the lead and links the lead
    // to that deal — all in one transaction, so a failure leaves nothing
    // half-created.
    ConvertLeadResponse convertLead(UUID id, ConvertLeadRequest request, UUID orgId, UUID userId);
}
