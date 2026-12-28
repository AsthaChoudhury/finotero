package com.finotero.domain.service.impl;

import com.finotero.domain.dto.pitch.Ask;
import com.finotero.domain.dto.pitch.Highlights;
import com.finotero.domain.dto.pitch.PitchResponse;
import com.finotero.domain.entity.CompanyHighlights;
import com.finotero.domain.entity.Deal;
import com.finotero.domain.entity.DealAsk;
import com.finotero.domain.exception.ConflictException;
import com.finotero.domain.exception.ResourceNotFoundException;
import com.finotero.domain.repository.ApplicationRepository;
import com.finotero.domain.repository.CompanyHighlightsRepository;
import com.finotero.domain.repository.DealAskRepository;
import com.finotero.domain.repository.DealRepository;
import com.finotero.domain.service.PitchService;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Objects;
import java.util.UUID;

@Service
public class PitchServiceImpl implements PitchService {

    private final CompanyHighlightsRepository highlightsRepository;
    private final DealAskRepository askRepository;
    private final DealRepository dealRepository;
    private final ApplicationRepository applicationRepository;
    private final CompanyAccess access;

    public PitchServiceImpl(CompanyHighlightsRepository highlightsRepository, DealAskRepository askRepository,
            DealRepository dealRepository, ApplicationRepository applicationRepository, CompanyAccess access) {
        this.highlightsRepository = highlightsRepository;
        this.askRepository = askRepository;
        this.dealRepository = dealRepository;
        this.applicationRepository = applicationRepository;
        this.access = access;
    }

    @Override
    @Transactional(readOnly = true)
    public PitchResponse getPitch(UUID companyId, UUID orgId, UUID userId, boolean isAdmin) {
        access.requireVisible(companyId, orgId, userId, isAdmin);
        return pitch(companyId, orgId, userId, isAdmin);
    }

    @Override
    @Transactional
    public PitchResponse saveHighlights(UUID companyId, Highlights highlights, UUID orgId, UUID userId,
            boolean isAdmin) {
        access.startChange(companyId, orgId, userId, isAdmin, "highlights");
        CompanyHighlights saved = highlightsRepository.findById(companyId)
                .orElseGet(() -> new CompanyHighlights(companyId, orgId));
        if (saved.getVersion() != highlights.version()) {
            throw new ConflictException("Someone else changed the highlights at the same time. Try again.");
        }
        saved.change(highlights, userId);
        highlightsRepository.save(saved);
        return pitch(companyId, orgId, userId, isAdmin);
    }

    @Override
    @Transactional
    public PitchResponse saveAsk(UUID companyId, Ask ask, UUID orgId, UUID userId, boolean isAdmin) {
        access.startChange(companyId, orgId, userId, isAdmin, "the ask");
        Deal deal = visibleDeals(companyId, orgId, userId, isAdmin).stream()
                .filter(d -> d.getId().equals(ask.dealId()))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Deal", "id", ask.dealId()));
        if (!isAdmin && !isAssigned(deal, userId)) {
            throw new AccessDeniedException("You are not assigned to this deal");
        }
        if (ask.applicationId() != null) {
            applicationRepository.findByIdAndOrganizationIdAndDeletedAtIsNull(ask.applicationId(), orgId)
                    .filter(a -> a.getDeal().getId().equals(deal.getId()))
                    .orElseThrow(() -> new ResourceNotFoundException("Lender file", "id", ask.applicationId()));
        }
        DealAsk saved = askRepository.findByOrganizationIdAndDealIdIn(orgId, List.of(deal.getId())).stream()
                .filter(a -> Objects.equals(a.getApplicationId(), ask.applicationId()))
                .findFirst()
                .orElseGet(() -> new DealAsk(orgId, deal.getId(), ask.applicationId()));
        saved.change(ask, userId);
        askRepository.save(saved);
        return pitch(companyId, orgId, userId, isAdmin);
    }

    private PitchResponse pitch(UUID companyId, UUID orgId, UUID userId, boolean isAdmin) {
        Highlights highlights = highlightsRepository.findById(companyId).map(CompanyHighlights::toDto)
                .orElseGet(Highlights::none);
        List<UUID> deals = visibleDeals(companyId, orgId, userId, isAdmin).stream().map(Deal::getId).toList();
        List<Ask> asks = deals.isEmpty() ? List.of()
                : askRepository.findByOrganizationIdAndDealIdIn(orgId, deals).stream().map(DealAsk::toDto).toList();
        return new PitchResponse(highlights, asks);
    }

    /** The same deals the user sees in the deal list: an agent's own and those with no one assigned. */
    private List<Deal> visibleDeals(UUID companyId, UUID orgId, UUID userId, boolean isAdmin) {
        return dealRepository.findAllByCompanyIdAndOrganizationId(companyId, orgId).stream()
                .filter(d -> isAdmin || d.getAssignedTo() == null || isAssigned(d, userId))
                .toList();
    }

    private static boolean isAssigned(Deal deal, UUID userId) {
        return deal.getAssignedTo() != null && deal.getAssignedTo().getId().equals(userId);
    }
}
