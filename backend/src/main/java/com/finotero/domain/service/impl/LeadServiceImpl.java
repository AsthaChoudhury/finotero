package com.finotero.domain.service.impl;

import com.finotero.domain.dto.lead.LeadRequest;
import com.finotero.domain.dto.lead.LeadResponse;
import com.finotero.domain.entity.Deal;
import com.finotero.domain.entity.Lead;
import com.finotero.domain.entity.Organization;
import com.finotero.domain.entity.Product;
import com.finotero.domain.entity.User;
import com.finotero.domain.enums.LeadStage;
import com.finotero.domain.exception.ResourceNotFoundException;
import com.finotero.domain.repository.DealRepository;
import com.finotero.domain.repository.LeadRepository;
import com.finotero.domain.repository.OrganizationRepository;
import com.finotero.domain.repository.ProductRepository;
import com.finotero.domain.repository.UserRepository;
import com.finotero.domain.service.LeadService;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class LeadServiceImpl implements LeadService {

    private final LeadRepository leadRepository;
    private final OrganizationRepository organizationRepository;
    private final UserRepository userRepository;
    private final ProductRepository productRepository;
    private final DealRepository dealRepository;

    public LeadServiceImpl(LeadRepository leadRepository,
            OrganizationRepository organizationRepository,
            UserRepository userRepository,
            ProductRepository productRepository,
            DealRepository dealRepository) {
        this.leadRepository = leadRepository;
        this.organizationRepository = organizationRepository;
        this.userRepository = userRepository;
        this.productRepository = productRepository;
        this.dealRepository = dealRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public List<LeadResponse> getAllLeads(UUID orgId, UUID currentUserId, boolean isAdmin) {
        List<Lead> leads = isAdmin
                ? leadRepository.findAllByOrganizationId(orgId)
                : leadRepository.findAllByOrganizationIdAndAssignedToId(orgId, currentUserId);
        return leads.stream().map(this::mapToResponse).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public LeadResponse getLeadById(UUID id, UUID orgId, UUID currentUserId, boolean isAdmin) {
        Lead lead = leadRepository.findByIdAndOrganizationId(id, orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Lead", "id", id));
        assertVisible(lead, currentUserId, isAdmin);
        return mapToResponse(lead);
    }

    @Override
    @Transactional
    public LeadResponse createLead(LeadRequest request, UUID orgId, UUID userId) {
        Organization organization = organizationRepository.findById(orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Organization", "id", orgId));
        User currentUser = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));

        Lead lead = new Lead();
        lead.setOrganization(organization);
        lead.setCreatedBy(currentUser);
        lead.setUpdatedBy(currentUser);

        mapRequestToEntity(request, lead, currentUser, orgId);

        Lead saved = leadRepository.save(lead);
        return mapToResponse(saved);
    }

    @Override
    @Transactional
    public LeadResponse updateLead(UUID id, LeadRequest request, UUID orgId, UUID userId) {
        Lead lead = leadRepository.findByIdAndOrganizationId(id, orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Lead", "id", id));
        User currentUser = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));

        mapRequestToEntity(request, lead, currentUser, orgId);
        lead.setUpdatedBy(currentUser);

        Lead updated = leadRepository.save(lead);
        return mapToResponse(updated);
    }

    @Override
    @Transactional
    public void softDeleteLead(UUID id, UUID orgId, UUID userId) {
        Lead lead = leadRepository.findByIdAndOrganizationId(id, orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Lead", "id", id));
        User currentUser = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));

        lead.setDeletedAt(OffsetDateTime.now());
        lead.setUpdatedBy(currentUser);
        leadRepository.save(lead);
    }

    private void assertVisible(Lead lead, UUID currentUserId, boolean isAdmin) {
        if (isAdmin) {
            return;
        }
        boolean assignedToCurrentUser = lead.getAssignedTo() != null
                && lead.getAssignedTo().getId().equals(currentUserId);
        if (!assignedToCurrentUser) {
            throw new AccessDeniedException("You are not assigned to this lead");
        }
    }

    private void mapRequestToEntity(LeadRequest request, Lead lead, User currentUser, UUID orgId) {
        lead.setName(request.name());
        lead.setCompanyName(request.companyName());
        lead.setPhone(request.phone());
        lead.setEmail(request.email());
        lead.setSource(request.source());
        lead.setStage(request.stage() != null ? LeadStage.valueOf(request.stage()) : LeadStage.NEW);
        lead.setNote(request.note());
        lead.setNextAt(request.nextAt());

        if (request.productId() != null) {
            Product product = productRepository.findByIdAndOrganizationId(request.productId(), orgId)
                    .orElseThrow(() -> new ResourceNotFoundException("Product", "id", request.productId()));
            lead.setProduct(product);
        } else {
            lead.setProduct(null);
        }

        if (request.convertedDealId() != null) {
            Deal deal = dealRepository.findByIdAndOrganizationId(request.convertedDealId(), orgId)
                    .orElseThrow(() -> new ResourceNotFoundException("Deal", "id", request.convertedDealId()));
            lead.setConvertedDeal(deal);
        } else {
            lead.setConvertedDeal(null);
        }

        if (request.assignedToId() != null) {
            if (lead.getAssignedTo() == null || !lead.getAssignedTo().getId().equals(request.assignedToId())) {
                User assignedTo = userRepository.findByIdAndOrganizationId(request.assignedToId(), orgId)
                        .orElseThrow(() -> new ResourceNotFoundException("User", "id", request.assignedToId()));
                lead.setAssignedTo(assignedTo);
                lead.setAssignedBy(currentUser);
                lead.setAssignedAt(OffsetDateTime.now());
            }
        } else {
            lead.setAssignedTo(null);
            lead.setAssignedBy(null);
            lead.setAssignedAt(null);
        }
    }

    private LeadResponse mapToResponse(Lead lead) {
        return new LeadResponse(
                lead.getId(),
                lead.getOrganization().getId(),
                lead.getName(),
                lead.getCompanyName(),
                lead.getPhone(),
                lead.getEmail(),
                lead.getSource(),
                lead.getProduct() != null ? lead.getProduct().getId() : null,
                lead.getStage() != null ? lead.getStage().name() : null,
                lead.getAssignedTo() != null ? lead.getAssignedTo().getId() : null,
                lead.getAssignedAt(),
                lead.getAssignedBy() != null ? lead.getAssignedBy().getId() : null,
                lead.getNote(),
                lead.getNextAt(),
                lead.getConvertedDeal() != null ? lead.getConvertedDeal().getId() : null,
                lead.getVersion(),
                lead.getCreatedAt(),
                lead.getUpdatedAt());
    }
}
