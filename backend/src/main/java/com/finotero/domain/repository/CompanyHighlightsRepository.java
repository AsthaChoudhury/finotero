package com.finotero.domain.repository;

import com.finotero.domain.entity.CompanyHighlights;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

/** Check access to the customer first; its id is the key. */
public interface CompanyHighlightsRepository extends JpaRepository<CompanyHighlights, UUID> {
}
