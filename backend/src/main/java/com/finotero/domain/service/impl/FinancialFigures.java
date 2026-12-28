package com.finotero.domain.service.impl;

import com.finotero.domain.exception.BadRequestException;

import java.math.BigDecimal;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

/** The figures a year can hold and what each may be. Keep in step with FIGURES in frontend/src/lib/financials.ts. */
final class FinancialFigures {

    /** Crore, zero or more. */
    private static final Set<String> AMOUNTS = Set.of(
            "revenue", "otherIncome", "cogs", "purchases", "employeeCost", "rent", "jobWork", "depreciation",
            "financeCost", "shareCapital", "ltDebt", "stDebt", "cmltd", "unsecuredPromoter", "tradePayables",
            "otherCL", "otherNCL", "grossBlock", "fixedAssets", "cwip", "intangibles", "investments", "inventory",
            "receivables", "cash", "otherCA", "totalAssets", "capex", "orderBook", "unbilled", "retention", "bgOut",
            "bgLimit", "contingent", "exportRevenue", "serviceRevenue", "loanBook", "guaranteeBook", "clientFunds",
            "projectCost", "salesBooked", "collections", "unsoldStock", "costIncurred", "burnMonthly");

    /** Crore, and can be below zero. */
    private static final Set<String> SIGNED_AMOUNTS = Set.of(
            "ebitda", "exceptional", "pbt", "tax", "pat", "netWorth", "cfo");

    private static final Set<String> COUNTS = Set.of("employees", "unitsSold", "stores");

    private static final Set<String> PERCENTS = Set.of("gnpa", "nnpa", "crar", "capacityUtil");

    private static final BigDecimal MAX_AMOUNT = new BigDecimal("10000000");
    private static final BigDecimal MAX_COUNT = new BigDecimal("1000000000");
    private static final BigDecimal MAX_PERCENT = new BigDecimal("1000");

    /** One rupee, in crore. */
    private static final int AMOUNT_DECIMALS = 7;

    private FinancialFigures() {
    }

    /** The figures without the empty ones, or an error naming the first one that cannot be right. */
    static Map<String, BigDecimal> check(Map<String, BigDecimal> figures) {
        Map<String, BigDecimal> out = new TreeMap<>();
        figures.forEach((key, value) -> {
            if (value != null) {
                checkOne(key, value);
                out.put(key, value);
            }
        });
        if (out.isEmpty()) {
            throw new BadRequestException("Enter at least one figure");
        }
        return out;
    }

    private static void checkOne(String key, BigDecimal value) {
        boolean signed = SIGNED_AMOUNTS.contains(key);
        if (signed || AMOUNTS.contains(key)) {
            require(key, value, signed, MAX_AMOUNT, AMOUNT_DECIMALS);
        } else if (COUNTS.contains(key)) {
            require(key, value, false, MAX_COUNT, 0);
        } else if (PERCENTS.contains(key)) {
            require(key, value, false, MAX_PERCENT, 2);
        } else {
            throw new BadRequestException("Unknown figure: " + key);
        }
    }

    private static void require(String key, BigDecimal value, boolean signed, BigDecimal max, int decimals) {
        // Size first: stripping zeros off a number like 1e999999999 is slow.
        if (value.abs().compareTo(max) > 0 || (!signed && value.signum() < 0)
                || (value.signum() != 0 && value.stripTrailingZeros().scale() > decimals)) {
            throw new BadRequestException("The figure for " + key + " is not valid");
        }
    }
}
