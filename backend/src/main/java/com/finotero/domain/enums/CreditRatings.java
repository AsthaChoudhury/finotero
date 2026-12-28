package com.finotero.domain.enums;

import java.util.List;

/** Long-term ratings, the best first. Keep in step with RATINGS in frontend/src/lib/lenderPolicy.ts. */
public final class CreditRatings {

    public static final List<String> ALL = List.of(
            "AAA", "AA+", "AA", "AA-", "A+", "A", "A-", "BBB+", "BBB", "BBB-", "BB+", "BB", "BB-", "B+", "B", "B-",
            "C", "D");

    private CreditRatings() {
    }
}
