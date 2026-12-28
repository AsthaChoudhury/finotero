package com.finotero.domain.service.impl;

import com.finotero.domain.dto.lenderplan.LenderPlanImportRequest;
import com.finotero.domain.dto.lenderplan.LenderPlanImportResponse;
import com.finotero.domain.dto.lenderplan.LenderPlanRequest;
import com.finotero.domain.dto.lenderplan.LenderPlanResponse;
import com.finotero.domain.dto.lenderplan.LenderPlanUpdateRequest;
import com.finotero.domain.entity.Lender;
import com.finotero.domain.entity.LenderPlan;
import com.finotero.domain.entity.Organization;
import com.finotero.domain.entity.User;
import com.finotero.domain.exception.ResourceNotFoundException;
import com.finotero.domain.repository.LenderAliasRepository;
import com.finotero.domain.repository.LenderPlanRepository;
import com.finotero.domain.repository.LenderRepository;
import com.finotero.domain.repository.OrganizationRepository;
import com.finotero.domain.repository.UserRepository;
import com.finotero.domain.service.LenderPlanService;
import com.finotero.domain.service.importing.RowResolver;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class LenderPlanServiceImpl implements LenderPlanService {

    private final LenderPlanRepository planRepository;
    private final LenderRepository lenderRepository;
    private final LenderAliasRepository lenderAliasRepository;
    private final OrganizationRepository organizationRepository;
    private final UserRepository userRepository;
    private final Clock clock;

    public LenderPlanServiceImpl(LenderPlanRepository planRepository, LenderRepository lenderRepository,
            LenderAliasRepository lenderAliasRepository, OrganizationRepository organizationRepository,
            UserRepository userRepository, Clock clock) {
        this.planRepository = planRepository;
        this.lenderRepository = lenderRepository;
        this.lenderAliasRepository = lenderAliasRepository;
        this.organizationRepository = organizationRepository;
        this.userRepository = userRepository;
        this.clock = clock;
    }

    @Override
    @Transactional(readOnly = true)
    public List<LenderPlanResponse> getPlans(UUID orgId) {
        return planRepository.findAllActive(orgId).stream().map(this::toResponse).toList();
    }

    @Override
    @Transactional
    public LenderPlanResponse savePlan(LenderPlanRequest r, UUID orgId, UUID userId) {
        Lender lender = lenderRepository.findByIdAndOrganizationId(r.lenderId(), orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Lender", "id", r.lenderId()));
        LenderPlan plan = planRepository.findOpen(orgId, lender.getId(), r.kind())
                .orElseGet(() -> newPlan(organization(orgId), user(userId, orgId), lender, r.kind()));
        plan.setDueOn(r.dueOn());
        plan.setNote(blankToNull(r.note()));
        return toResponse(planRepository.save(plan));
    }

    @Override
    @Transactional
    public LenderPlanResponse updatePlan(UUID id, LenderPlanUpdateRequest r, UUID orgId) {
        LenderPlan plan = findActive(id, orgId);
        plan.setDueOn(r.dueOn());
        plan.setNote(blankToNull(r.note()));
        plan.setLenderType(blankToNull(r.type()));
        plan.setOutreachStatus(blankToNull(r.status()));
        plan.setDoneOn(r.doneOn());
        return toResponse(planRepository.save(plan));
    }

    @Override
    @Transactional
    public void deletePlan(UUID id, UUID orgId) {
        LenderPlan plan = findActive(id, orgId);
        plan.setDeletedAt(OffsetDateTime.now());
        planRepository.save(plan);
    }

    @Override
    @Transactional
    public LenderPlanImportResponse importPlans(LenderPlanImportRequest request, UUID orgId, UUID userId) {
        Organization org = organization(orgId);
        User user = user(userId, orgId);
        Map<String, Lender> lenders = lendersByName(orgId);
        Set<String> taken = new HashSet<>();
        planRepository.findAllActive(orgId)
                .forEach(p -> taken.add(slot(p.getLender(), p.getKind(), p.getDoneOn())));

        int imported = 0;
        int alreadyThere = 0;
        Set<String> unmatched = new LinkedHashSet<>();
        for (LenderPlanImportRequest.Item item : request.plans()) {
            Lender lender = lenders.get(RowResolver.normalize(item.lenderName()));
            if (lender == null) {
                unmatched.add(item.lenderName().trim());
                continue;
            }
            if (!taken.add(slot(lender, item.kind(), item.doneOn()))) {
                alreadyThere++;
                continue;
            }
            LenderPlan plan = newPlan(org, user, lender, item.kind());
            plan.setDueOn(item.dueOn());
            plan.setNote(blankToNull(item.note()));
            plan.setLenderType(blankToNull(item.type()));
            plan.setOutreachStatus(blankToNull(item.status()));
            plan.setDoneOn(item.doneOn());
            if (item.addedOn() != null) {
                plan.setCreatedAt(item.addedOn().atStartOfDay(clock.getZone()).toOffsetDateTime());
            }
            planRepository.save(plan);
            imported++;
        }
        return new LenderPlanImportResponse(imported, alreadyThere, List.copyOf(unmatched));
    }

    /** An open plan takes one slot per lender and kind; finished ones take one per day finished. */
    private static String slot(Lender lender, String kind, LocalDate doneOn) {
        return lender.getId() + "|" + kind + "|" + (doneOn == null ? "open" : doneOn);
    }

    /** A lender's own name beats another lender's alias. */
    private Map<String, Lender> lendersByName(UUID orgId) {
        Map<String, Lender> byName = new HashMap<>();
        lenderRepository.findAllByOrganizationId(orgId)
                .forEach(l -> byName.putIfAbsent(RowResolver.normalize(l.getName()), l));
        lenderAliasRepository.findAllByOrganizationId(orgId).stream()
                .filter(a -> a.getLender().getDeletedAt() == null)
                .forEach(a -> byName.putIfAbsent(RowResolver.normalize(a.getAlias()), a.getLender()));
        return byName;
    }

    private static LenderPlan newPlan(Organization org, User user, Lender lender, String kind) {
        LenderPlan plan = new LenderPlan();
        plan.setOrganization(org);
        plan.setCreatedBy(user);
        plan.setLender(lender);
        plan.setKind(kind);
        return plan;
    }

    private LenderPlan findActive(UUID id, UUID orgId) {
        return planRepository.findActive(id, orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Lender plan", "id", id));
    }

    private Organization organization(UUID orgId) {
        return organizationRepository.findById(orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Organization", "id", orgId));
    }

    private User user(UUID userId, UUID orgId) {
        return userRepository.findByIdAndOrganizationId(userId, orgId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private LenderPlanResponse toResponse(LenderPlan p) {
        return new LenderPlanResponse(p.getId(), p.getLender().getId(), p.getLender().getName(), p.getKind(),
                p.getDueOn(), p.getNote(), p.getLenderType(), p.getOutreachStatus(), p.getDoneOn(),
                p.getCreatedAt());
    }
}
