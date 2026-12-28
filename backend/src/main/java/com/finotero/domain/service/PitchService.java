package com.finotero.domain.service;

import com.finotero.domain.dto.pitch.Ask;
import com.finotero.domain.dto.pitch.Highlights;
import com.finotero.domain.dto.pitch.PitchResponse;

import java.util.UUID;

/** What goes on a customer's one-pager: the highlights, and what each deal or lender file asks for. */
public interface PitchService {

    PitchResponse getPitch(UUID companyId, UUID orgId, UUID userId, boolean isAdmin);

    PitchResponse saveHighlights(UUID companyId, Highlights highlights, UUID orgId, UUID userId, boolean isAdmin);

    PitchResponse saveAsk(UUID companyId, Ask ask, UUID orgId, UUID userId, boolean isAdmin);
}
