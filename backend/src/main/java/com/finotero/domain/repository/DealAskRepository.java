package com.finotero.domain.repository;

import com.finotero.domain.entity.DealAsk;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface DealAskRepository extends JpaRepository<DealAsk, UUID> {

    List<DealAsk> findByOrganizationIdAndDealIdIn(UUID organizationId, Collection<UUID> dealIds);
}
