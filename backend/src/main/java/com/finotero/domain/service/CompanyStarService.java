package com.finotero.domain.service;

import java.util.List;
import java.util.UUID;

/** Each user's own starred customers. Every method returns the list as that user sees it, in order. */
public interface CompanyStarService {

    List<UUID> getStars(UUID orgId, UUID userId, boolean isAdmin);

    List<UUID> star(UUID companyId, UUID orgId, UUID userId, boolean isAdmin);

    List<UUID> unstar(UUID companyId, UUID orgId, UUID userId, boolean isAdmin);

    /** Puts these customers first in this order, starring any that are new. Stars left out stay, at the end. */
    List<UUID> saveOrder(List<UUID> companyIds, UUID orgId, UUID userId, boolean isAdmin);
}
