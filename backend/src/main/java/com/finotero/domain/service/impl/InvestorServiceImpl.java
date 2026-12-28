package com.finotero.domain.service.impl;

import com.finotero.domain.dto.investor.InvestorRequest;
import com.finotero.domain.dto.investor.InvestorResponse;
import com.finotero.domain.entity.Investor;
import com.finotero.domain.exception.BadRequestException;
import com.finotero.domain.exception.ConflictException;
import com.finotero.domain.exception.ResourceNotFoundException;
import com.finotero.domain.repository.InvestorRepository;
import com.finotero.domain.service.InvestorService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class InvestorServiceImpl implements InvestorService {

    private final InvestorRepository investorRepository;

    InvestorServiceImpl(InvestorRepository investorRepository) {
        this.investorRepository = investorRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public List<InvestorResponse> getInvestors(UUID orgId) {
        return investorRepository.findActive(orgId).stream().map(InvestorServiceImpl::toResponse).toList();
    }

    @Override
    @Transactional
    public InvestorResponse addInvestor(InvestorRequest request, UUID orgId, UUID userId) {
        Investor investor = new Investor(orgId, userId);
        apply(investor, request, orgId, userId);
        return toResponse(investorRepository.saveAndFlush(investor));
    }

    @Override
    @Transactional
    public InvestorResponse updateInvestor(UUID id, InvestorRequest request, UUID orgId, UUID userId) {
        Investor investor = lock(id, orgId);
        if (request.version() == null || request.version() != investor.getVersion()) {
            throw new ConflictException("Someone else changed this investor. Close it and open it again.");
        }
        apply(investor, request, orgId, userId);
        return toResponse(investorRepository.saveAndFlush(investor));
    }

    @Override
    @Transactional
    public void deleteInvestor(UUID id, UUID orgId, UUID userId) {
        lock(id, orgId).delete(userId);
    }

    private Investor lock(UUID id, UUID orgId) {
        return investorRepository.lockActive(id, orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Investor", "id", id));
    }

    private void apply(Investor investor, InvestorRequest r, UUID orgId, UUID userId) {
        if (r.ticketMin() != null && r.ticketMax() != null && r.ticketMin().compareTo(r.ticketMax()) > 0) {
            throw new BadRequestException("The smallest ticket is larger than the largest");
        }
        if (!PolicyCriteria.FAMILIES.containsAll(r.industries())) {
            throw new BadRequestException("Unknown industry");
        }
        String name = oneLine(r.name());
        boolean taken = investorRepository.findActive(orgId).stream()
                .anyMatch(i -> i != investor && i.getName().equalsIgnoreCase(name));
        if (taken) {
            throw new ConflictException(name + " is already on the list");
        }
        investor.change(name, r.kind(), r.ticketMin(), r.ticketMax(), r.industries().stream().distinct().toList(),
                oneLine(r.stages()), oneLine(r.notes()), userId);
    }

    private static String oneLine(String s) {
        return s == null || s.isBlank() ? null : s.strip().replaceAll("\\s+", " ");
    }

    private static InvestorResponse toResponse(Investor i) {
        return new InvestorResponse(i.getId(), i.getName(), i.getKind(), i.getTicketMin(), i.getTicketMax(),
                i.getIndustries(), i.getStages(), i.getNotes(), i.getVersion());
    }
}
