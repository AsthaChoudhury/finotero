package com.finotero.domain.dto.importing;

import java.util.UUID;

// Manual overrides applied to one staged row before commit. Any field left
// null keeps the resolver's own best guess. skip=true excludes the row from
// commit entirely (e.g. a junk/duplicate sheet row).
public record ImportRowResolutionRequest(
        UUID companyId,
        UUID lenderId,
        UUID productId,
        UUID assignedUserId,
        String mappedStatus,
        Boolean skip) {
}
