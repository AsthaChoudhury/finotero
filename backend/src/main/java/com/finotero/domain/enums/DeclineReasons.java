package com.finotero.domain.enums;

import java.util.Set;

/** Why a lender said no. Keep in step with DECLINE_REASONS in frontend/src/lib/lenderPolicy.ts. */
public final class DeclineReasons {

    public static final Set<String> ALL = Set.of(
            "turnover", "profit", "leverage", "liquidity", "repay", "vintage", "bureau", "banking", "gst", "sector",
            "geo", "ticket", "collateral", "rating", "docs", "anchor", "policy", "other");

    private DeclineReasons() {
    }
}
