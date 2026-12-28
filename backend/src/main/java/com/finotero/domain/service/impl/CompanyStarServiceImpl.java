package com.finotero.domain.service.impl;

import com.finotero.domain.exception.ResourceNotFoundException;
import com.finotero.domain.repository.CompanyRepository;
import com.finotero.domain.repository.CompanyStarRepository;
import com.finotero.domain.service.CompanyStarService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
public class CompanyStarServiceImpl implements CompanyStarService {

    private final CompanyStarRepository starRepository;
    private final CompanyRepository companyRepository;

    public CompanyStarServiceImpl(CompanyStarRepository starRepository, CompanyRepository companyRepository) {
        this.starRepository = starRepository;
        this.companyRepository = companyRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public List<UUID> getStars(UUID orgId, UUID userId, boolean isAdmin) {
        List<UUID> ids = starRepository.findCompanyIds(userId, orgId);
        Set<UUID> visible = visible(ids, orgId, userId, isAdmin);
        return ids.stream().filter(visible::contains).toList();
    }

    @Override
    @Transactional
    public List<UUID> star(UUID companyId, UUID orgId, UUID userId, boolean isAdmin) {
        requireVisible(List.of(companyId), orgId, userId, isAdmin);
        starRepository.add(userId, companyId, orgId);
        return getStars(orgId, userId, isAdmin);
    }

    @Override
    @Transactional
    public List<UUID> unstar(UUID companyId, UUID orgId, UUID userId, boolean isAdmin) {
        starRepository.remove(userId, companyId, orgId);
        return getStars(orgId, userId, isAdmin);
    }

    @Override
    @Transactional
    public List<UUID> saveOrder(List<UUID> companyIds, UUID orgId, UUID userId, boolean isAdmin) {
        Set<UUID> ordered = new LinkedHashSet<>(companyIds);
        requireVisible(ordered, orgId, userId, isAdmin);
        ordered.addAll(starRepository.findCompanyIds(userId, orgId));
        int position = 0;
        for (UUID id : ordered) {
            starRepository.place(userId, id, orgId, position++);
        }
        return getStars(orgId, userId, isAdmin);
    }

    private void requireVisible(Collection<UUID> ids, UUID orgId, UUID userId, boolean isAdmin) {
        Set<UUID> visible = visible(ids, orgId, userId, isAdmin);
        for (UUID id : ids) {
            if (!visible.contains(id)) {
                throw new ResourceNotFoundException("Company", "id", id);
            }
        }
    }

    private Set<UUID> visible(Collection<UUID> ids, UUID orgId, UUID userId, boolean isAdmin) {
        if (ids.isEmpty()) {
            return Set.of();
        }
        return new HashSet<>(isAdmin
                ? companyRepository.filterActive(ids, orgId)
                : companyRepository.filterVisibleToAgent(ids, orgId, userId));
    }
}
