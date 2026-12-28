package com.finotero.domain.service.impl;

import com.finotero.domain.enums.CreditRatings;
import com.finotero.domain.enums.EntityType;
import com.finotero.domain.exception.BadRequestException;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.stream.Collectors;

/** The rules a policy can hold and what each may be. Keep in step with frontend/src/lib/lenderPolicy.ts. */
final class PolicyCriteria {

    private record Range(String min, String max, int decimals) {
    }

    private static final Range CRORE = new Range("0", "1000000", 4);
    private static final Range TIMES = new Range("0", "100", 2);
    private static final Range PERCENT = new Range("0", "100", 2);
    private static final Range POSITIVE_YEARS = new Range("1", "5", 0);

    private static final Map<String, Range> NUMBERS = Map.ofEntries(
            Map.entry("ticketMin", CRORE), Map.entry("ticketMax", CRORE), Map.entry("minTurnover", CRORE),
            Map.entry("minTurnoverTrader", CRORE), Map.entry("minNetWorth", CRORE),
            Map.entry("minIcr", TIMES), Map.entry("minCurrentRatio", TIMES), Map.entry("maxDe", TIMES),
            Map.entry("maxTolTnw", TIMES), Map.entry("maxDebtEbitda", TIMES), Map.entry("minDscr", TIMES),
            Map.entry("minEbitdaMargin", PERCENT), Map.entry("maxTurnoverDrop", PERCENT),
            Map.entry("maxWcToTurnover", PERCENT),
            Map.entry("patPositiveYears", POSITIVE_YEARS), Map.entry("netWorthPositiveYears", POSITIVE_YEARS),
            Map.entry("cfoPositiveYears", POSITIVE_YEARS),
            Map.entry("minVintage", new Range("0", "100", 1)), Map.entry("maxDebtorDays", new Range("0", "1000", 0)),
            Map.entry("tenorMonths", new Range("1", "600", 0)));

    /** Shown for a person to confirm, never checked. */
    private static final Set<String> TEXTS = Set.of(
            "bureau", "banking", "gst", "collateral", "location", "otherRules", "pricing", "turnaround");

    /** Groups of business types. Investors use them too. */
    static final Set<String> FAMILIES = Set.of(
            "epc", "realty", "mfg", "fmcg", "dealer", "jewel", "trading", "services", "nbfc");

    private static final Map<String, Set<String>> LISTS = Map.of(
            "entityTypes", Arrays.stream(EntityType.values()).map(Enum::name).collect(Collectors.toUnmodifiableSet()),
            "familiesOnly", FAMILIES,
            "familiesOut", FAMILIES);

    private static final int MAX_TEXT = 300;

    private PolicyCriteria() {
    }

    /** The rules without the empty ones, or an error naming the first one that cannot be right. */
    static Map<String, Object> check(Map<String, Object> criteria) {
        Map<String, Object> out = new TreeMap<>();
        criteria.forEach((key, value) -> {
            Object clean = value == null ? null : checkOne(key, value);
            if (clean != null) {
                out.put(key, clean);
            }
        });
        if (out.isEmpty()) {
            throw new BadRequestException("Enter at least one rule");
        }
        if (out.get("ticketMin") instanceof BigDecimal min && out.get("ticketMax") instanceof BigDecimal max
                && min.compareTo(max) > 0) {
            throw new BadRequestException("The smallest ticket is larger than the largest");
        }
        return out;
    }

    private static Object checkOne(String key, Object value) {
        if (NUMBERS.containsKey(key)) {
            return number(key, value, NUMBERS.get(key));
        }
        if (TEXTS.contains(key)) {
            return text(key, value);
        }
        if (LISTS.containsKey(key)) {
            return list(key, value, LISTS.get(key));
        }
        if (key.equals("minRating")) {
            return require(key, value, CreditRatings.ALL.contains(value));
        }
        if (key.equals("unratedOk")) {
            require(key, value, value instanceof Boolean);
            return Boolean.TRUE.equals(value) ? true : null;
        }
        throw new BadRequestException("Unknown rule: " + key);
    }

    private static BigDecimal number(String key, Object value, Range range) {
        require(key, value, value instanceof Number);
        BigDecimal n;
        try {
            n = new BigDecimal(value.toString());
        } catch (NumberFormatException e) {
            throw invalid(key);
        }
        // Size first: stripping zeros off a number like 1e999999999 is slow.
        boolean valid = n.compareTo(new BigDecimal(range.min())) >= 0 && n.compareTo(new BigDecimal(range.max())) <= 0
                && (n.signum() == 0 || n.stripTrailingZeros().scale() <= range.decimals());
        require(key, value, valid);
        return n;
    }

    private static String text(String key, Object value) {
        require(key, value, value instanceof String s && s.length() <= MAX_TEXT);
        String s = ((String) value).strip();
        return s.isEmpty() ? null : s;
    }

    private static List<?> list(String key, Object value, Set<String> allowed) {
        require(key, value, value instanceof List<?> l && l.stream().allMatch(v -> v != null && allowed.contains(v)));
        List<?> distinct = ((List<?>) value).stream().distinct().toList();
        return distinct.isEmpty() ? null : distinct;
    }

    private static Object require(String key, Object value, boolean valid) {
        if (!valid) {
            throw invalid(key);
        }
        return value;
    }

    private static BadRequestException invalid(String key) {
        return new BadRequestException("The rule for " + key + " is not valid");
    }
}
