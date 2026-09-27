package com.finotero.domain.dto.lead;

import java.time.OffsetDateTime;

// Only the fields an agent can reasonably propose changing on a lead they
// don't have direct write access to. Reassignment and profile edits stay
// admin-only through the direct PUT; this is deliberately narrower than
// "any field" to avoid a generic reflection-based patcher for a JSON diff
// of arbitrary Lead columns. Null means "not proposing a change to this
// field" — at least one must be non-null.
public record LeadChangeRequestCreateRequest(
        String stage,
        String note,
        OffsetDateTime nextAt,
        String reason) {
}
