package com.finotero.domain.service.impl;

import com.finotero.domain.dto.companyprospect.CompanyProspectRequest;
import com.finotero.domain.dto.companyprospect.CompanyProspectResponse;
import com.finotero.domain.entity.CompanyProspect;
import com.finotero.domain.exception.BadRequestException;
import com.finotero.domain.exception.ConflictException;
import com.finotero.domain.exception.ResourceNotFoundException;
import com.finotero.domain.repository.CompanyProspectRepository;
import com.finotero.domain.service.CompanyProspectService;
import com.finotero.domain.service.importing.RowResolver;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class CompanyProspectServiceImpl implements CompanyProspectService {

    private final CompanyProspectRepository prospectRepository;
    private final CompanyAccess access;

    public CompanyProspectServiceImpl(CompanyProspectRepository prospectRepository, CompanyAccess access) {
        this.prospectRepository = prospectRepository;
        this.access = access;
    }

    @Override
    @Transactional(readOnly = true)
    public List<CompanyProspectResponse> getProspects(UUID companyId, UUID orgId, UUID userId, boolean isAdmin) {
        access.requireVisible(companyId, orgId, userId, isAdmin);
        return list(companyId, orgId);
    }

    @Override
    @Transactional
    public List<CompanyProspectResponse> addProspect(UUID companyId, CompanyProspectRequest request, UUID orgId,
            UUID userId, boolean isAdmin) {
        startChange(companyId, orgId, userId, isAdmin);
        CompanyProspect prospect = new CompanyProspect(orgId, companyId, userId);
        apply(prospect, request, companyId, orgId);
        prospectRepository.save(prospect);
        return list(companyId, orgId);
    }

    @Override
    @Transactional
    public List<CompanyProspectResponse> updateProspect(UUID companyId, UUID prospectId,
            CompanyProspectRequest request, UUID orgId, UUID userId, boolean isAdmin) {
        startChange(companyId, orgId, userId, isAdmin);
        apply(find(prospectId, companyId, orgId), request, companyId, orgId);
        return list(companyId, orgId);
    }

    @Override
    @Transactional
    public List<CompanyProspectResponse> deleteProspect(UUID companyId, UUID prospectId, UUID orgId, UUID userId,
            boolean isAdmin) {
        startChange(companyId, orgId, userId, isAdmin);
        find(prospectId, companyId, orgId).setDeletedAt(OffsetDateTime.now());
        return list(companyId, orgId);
    }

    private void startChange(UUID companyId, UUID orgId, UUID userId, boolean isAdmin) {
        access.startChange(companyId, orgId, userId, isAdmin, "possible lenders");
    }

    private void apply(CompanyProspect prospect, CompanyProspectRequest request, UUID companyId, UUID orgId) {
        String name = request.name().strip().replaceAll("\\s+", " ");
        if (name.isEmpty()) {
            throw new BadRequestException("Name is required");
        }
        String key = RowResolver.normalize(name);
        // Changing only the type or note must work even if a file with that lender was opened since.
        if (!key.equals(RowResolver.normalize(prospect.getName()))) {
            requireUnused(name, key, companyId, orgId);
        }
        prospect.setName(name);
        prospect.setKind(request.kind());
        prospect.setNote(request.note() == null || request.note().isBlank() ? null : request.note().strip());
    }

    private void requireUnused(String name, String key, UUID companyId, UUID orgId) {
        if (prospectRepository.findActive(companyId, orgId).stream()
                .anyMatch(p -> RowResolver.normalize(p.getName()).equals(key))) {
            throw new ConflictException(name + " is already on this list");
        }
        if (prospectRepository.findLenderNamesWithFile(companyId, orgId).stream()
                .anyMatch(n -> RowResolver.normalize(n).equals(key))) {
            throw new ConflictException(name + " already has a lender file on this customer");
        }
    }

    private CompanyProspect find(UUID prospectId, UUID companyId, UUID orgId) {
        return prospectRepository.findActive(companyId, orgId).stream()
                .filter(p -> p.getId().equals(prospectId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Prospect", "id", prospectId));
    }

    private List<CompanyProspectResponse> list(UUID companyId, UUID orgId) {
        return prospectRepository.findActive(companyId, orgId).stream()
                .map(p -> new CompanyProspectResponse(p.getId(), p.getName(), p.getKind(), p.getNote()))
                .toList();
    }
}
