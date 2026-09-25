package com.finotero.domain.service;

import com.finotero.domain.entity.Lead;
import java.util.List;
import java.util.UUID;

public interface LeadService {
    List<Lead> getAllLeads();

    Lead getLeadById(UUID id);

    Lead createLead(Lead lead);

    Lead updateLead(UUID id, Lead leadDetails);

    void deleteLead(UUID id);
}