package com.finotero.domain.enums;

public enum ImportRowStatus {
    // Confidently matched/creatable, no human input needed before commit.
    READY,
    // Something is ambiguous (fuzzy lender match, unmapped status, ...) —
    // has a best-guess default but a human should confirm it.
    NEEDS_REVIEW,
    // Row is unusable (e.g. no company name at all) — excluded from commit.
    ERROR
}
