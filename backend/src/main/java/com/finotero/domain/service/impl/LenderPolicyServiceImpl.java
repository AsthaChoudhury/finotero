package com.finotero.domain.service.impl;

import com.finotero.domain.dto.lenderpolicy.LenderEvidence;
import com.finotero.domain.dto.lenderpolicy.LenderPolicyRequest;
import com.finotero.domain.dto.lenderpolicy.LenderPolicyResponse;
import com.finotero.domain.entity.LenderPolicy;
import com.finotero.domain.exception.BadRequestException;
import com.finotero.domain.exception.ConflictException;
import com.finotero.domain.exception.ResourceNotFoundException;
import com.finotero.domain.repository.LenderPolicyRepository;
import com.finotero.domain.repository.LenderRepository;
import com.finotero.domain.repository.ProductRepository;
import com.finotero.domain.service.LenderPolicyService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Service
public class LenderPolicyServiceImpl implements LenderPolicyService {

    private final LenderPolicyRepository policyRepository;
    private final LenderRepository lenderRepository;
    private final ProductRepository productRepository;
    private final CompanyAccess access;
    private final LenderEvidenceReader evidence;
    private final Clock clock;

    LenderPolicyServiceImpl(LenderPolicyRepository policyRepository, LenderRepository lenderRepository,
            ProductRepository productRepository, CompanyAccess access, LenderEvidenceReader evidence, Clock clock) {
        this.policyRepository = policyRepository;
        this.lenderRepository = lenderRepository;
        this.productRepository = productRepository;
        this.access = access;
        this.evidence = evidence;
        this.clock = clock;
    }

    @Override
    @Transactional(readOnly = true)
    public List<LenderPolicyResponse> getPolicies(UUID orgId) {
        return policyRepository.findActive(orgId).stream().map(LenderPolicyServiceImpl::toResponse).toList();
    }

    @Override
    @Transactional
    public LenderPolicyResponse addPolicy(LenderPolicyRequest request, UUID orgId, UUID userId) {
        lenderRepository.findByIdAndOrganizationId(request.lenderId(), orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Lender", "id", request.lenderId()));
        LenderPolicy policy = new LenderPolicy(orgId, request.lenderId(), userId);
        apply(policy, request, orgId, userId);
        return toResponse(policyRepository.saveAndFlush(policy));
    }

    @Override
    @Transactional
    public LenderPolicyResponse updatePolicy(UUID id, LenderPolicyRequest request, UUID orgId, UUID userId) {
        LenderPolicy policy = lock(id, orgId);
        if (!policy.getLenderId().equals(request.lenderId())) {
            throw new BadRequestException("A policy cannot move to another lender");
        }
        if (request.version() == null || request.version() != policy.getVersion()) {
            throw new ConflictException("Someone else changed this policy. Close it and open it again.");
        }
        policyRepository.keepHistory(id, userId);
        apply(policy, request, orgId, userId);
        return toResponse(policyRepository.saveAndFlush(policy));
    }

    @Override
    @Transactional
    public void deletePolicy(UUID id, UUID orgId, UUID userId) {
        LenderPolicy policy = lock(id, orgId);
        policyRepository.keepHistory(id, userId);
        policy.delete(userId);
    }

    @Override
    @Transactional(readOnly = true)
    public List<LenderEvidence> getEvidence(UUID companyId, UUID orgId, UUID userId, boolean isAdmin) {
        access.requireVisible(companyId, orgId, userId, isAdmin);
        return evidence.read(companyId, orgId, userId, isAdmin);
    }

    private LenderPolicy lock(UUID id, UUID orgId) {
        return policyRepository.lockActive(id, orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Lender policy", "id", id));
    }

    private void apply(LenderPolicy policy, LenderPolicyRequest r, UUID orgId, UUID userId) {
        // A day's grace: the server's clock can be behind the date where the user is.
        if (r.policyDate().isAfter(LocalDate.now(clock).plusDays(1))) {
            throw new BadRequestException("The policy date is in the future");
        }
        List<UUID> productIds = r.productIds().stream().distinct().toList();
        productIds.forEach(p -> productRepository.findByIdAndOrganizationId(p, orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Product", "id", p)));
        String name = oneLine(r.name());
        boolean taken = policyRepository.findActive(orgId).stream()
                .anyMatch(p -> p != policy && p.getLenderId().equals(policy.getLenderId())
                        && p.getName().equalsIgnoreCase(name));
        if (taken) {
            throw new ConflictException("This lender already has a policy called " + name);
        }
        policy.change(name, r.kind(), productIds, PolicyCriteria.check(r.criteria()), r.policyDate(),
                oneLine(r.source()), r.notes() == null || r.notes().isBlank() ? null : r.notes().strip(), userId);
    }

    private static String oneLine(String s) {
        return s == null || s.isBlank() ? null : s.strip().replaceAll("\\s+", " ");
    }

    private static LenderPolicyResponse toResponse(LenderPolicy p) {
        return new LenderPolicyResponse(p.getId(), p.getLenderId(), p.getName(), p.getKind(), p.getProductIds(),
                p.getCriteria(), p.getPolicyDate(), p.getSource(), p.getNotes(), p.getVersion(), p.getUpdatedAt());
    }
}
