package com.finotero.domain.service.impl;

import com.finotero.domain.entity.Lead;
import com.finotero.domain.repository.LeadRepository;
import com.finotero.domain.exception.ResourceNotFoundException;
import com.finotero.domain.service.LeadService;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;

@Service
public class LeadServiceImpl implements LeadService {

    private final LeadRepository leadRepository;

    public LeadServiceImpl(LeadRepository leadRepository) {
        this.leadRepository = leadRepository;
    }

    @Override
    public List<Lead> getAllLeads() {
        return leadRepository.findAll();
    }

    @Override
    public Lead getLeadById(UUID id) {
        return leadRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Lead not found with id: " + id));
    }

    @Override
    public Lead createLead(Lead lead) {
        return leadRepository.save(lead);
    }

    @Override
    public Lead updateLead(UUID id, Lead leadDetails) {
        Lead existingLead = getLeadById(id);
        // Map details from leadDetails to existingLead
        return leadRepository.save(existingLead);
    }

    @Override
    public void deleteLead(UUID id) {
        Lead existingLead = getLeadById(id);
        leadRepository.delete(existingLead);
    }
}