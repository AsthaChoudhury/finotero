package com.finotero.domain.service.importing;

import com.finotero.domain.dto.importing.ImportIssue;
import com.finotero.domain.entity.Company;
import com.finotero.domain.entity.Lender;
import com.finotero.domain.entity.LenderAlias;
import com.finotero.domain.entity.Product;
import com.finotero.domain.entity.User;
import com.finotero.domain.enums.ApplicationStatus;
import com.finotero.domain.enums.ImportRowStatus;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;

// Matches one ParsedRow against the org's existing companies/lenders/
// products/users. Doesn't touch the database or create anything — that's
// ImportServiceImpl's job at preview (persist the staged row) and commit
// (create real records) time. Kept separate so the matching heuristics can
// be tuned without touching persistence code, which is the point of the
// "run it, see what breaks, fix mapping, re-run" loop.
public final class RowResolver {

    private RowResolver() {
    }

    public static final Set<String> BLANK_LENDER_TOKENS = Set.of("-", "unassigned", "na", "n/a", "none", "tbd");

    public record Context(List<Company> companies, List<Lender> lenders, List<LenderAlias> aliases,
            List<Product> products, List<User> users) {
    }

    public record Result(
            Company matchedCompany,
            String dealGroupKey,
            Lender matchedLender,
            Product matchedProduct,
            ApplicationStatus mappedStatus,
            User matchedAssignedUser,
            List<ImportIssue> issues,
            ImportRowStatus rowStatus) {
    }

    public static Result resolve(ParsedRow row, Context ctx) {
        List<ImportIssue> issues = new ArrayList<>();

        if (isBlank(row.companyNameRaw)) {
            issues.add(new ImportIssue("MISSING_COMPANY", "Row has no company/customer name"));
            return new Result(null, null, null, null, null, null, issues, ImportRowStatus.ERROR);
        }

        Company matchedCompany = ctx.companies().stream()
                .filter(c -> c.getName().equalsIgnoreCase(row.companyNameRaw.trim()))
                .findFirst().orElse(null);

        String dealGroupKey = normalize(row.companyNameRaw) + "|"
                + (row.amountRequested == null ? "" : row.amountRequested.stripTrailingZeros().toPlainString())
                + "|" + normalize(row.fiPlanRaw);

        Lender matchedLender = null;
        if (!isBlank(row.lenderRaw) && !BLANK_LENDER_TOKENS.contains(normalize(row.lenderRaw))) {
            matchedLender = resolveLender(row.lenderRaw, ctx, issues);
        }

        Product matchedProduct = null;
        if (!isBlank(row.productRaw)) {
            matchedProduct = ctx.products().stream()
                    .filter(p -> p.getName().equalsIgnoreCase(row.productRaw.trim())
                            || p.getCode().equalsIgnoreCase(row.productRaw.trim()))
                    .findFirst().orElse(null);
            // Not found isn't flagged — a new product code is low-risk and
            // gets auto-created at commit.
        }

        ApplicationStatus mappedStatus = null;
        if (!isBlank(row.statusRaw)) {
            StatusMapper.Mapping mapping = StatusMapper.lookup(row.statusRaw);
            if (mapping == null) {
                issues.add(new ImportIssue("UNKNOWN_STATUS",
                        "Unrecognized status '" + row.statusRaw + "' — will default to Meeting Pending unless set manually"));
            } else {
                mappedStatus = mapping.status();
                if (mapping.confidence() == StatusMapper.Confidence.APPROXIMATE) {
                    issues.add(new ImportIssue("APPROXIMATE_STATUS",
                            "'" + row.statusRaw + "' has no exact match in the pipeline — mapped to "
                                    + mapping.status() + ", please confirm"));
                }
            }
        }

        User matchedAssignedUser = null;
        if (!isBlank(row.assignedRaw)) {
            matchedAssignedUser = ctx.users().stream()
                    .filter(u -> u.getName().equalsIgnoreCase(row.assignedRaw.trim())
                            || u.getName().toLowerCase().startsWith(row.assignedRaw.trim().toLowerCase()))
                    .findFirst().orElse(null);
            if (matchedAssignedUser == null) {
                issues.add(new ImportIssue("UNKNOWN_ASSIGNEE",
                        "Could not match assigned user '" + row.assignedRaw + "' to anyone in the team"));
            }
        }

        ImportRowStatus rowStatus = issues.isEmpty() ? ImportRowStatus.READY : ImportRowStatus.NEEDS_REVIEW;
        return new Result(matchedCompany, dealGroupKey, matchedLender, matchedProduct, mappedStatus,
                matchedAssignedUser, issues, rowStatus);
    }

    private static Lender resolveLender(String raw, Context ctx, List<ImportIssue> issues) {
        String normalized = normalize(raw);

        for (LenderAlias alias : ctx.aliases()) {
            if (normalize(alias.getAlias()).equals(normalized)) {
                return alias.getLender();
            }
        }

        for (Lender lender : ctx.lenders()) {
            if (lender.getName().equalsIgnoreCase(raw.trim())) {
                return lender;
            }
        }

        String aggressive = normalizeAggressive(raw);
        List<Lender> fuzzyMatches = ctx.lenders().stream()
                .filter(l -> normalizeAggressive(l.getName()).equals(aggressive))
                .toList();
        if (fuzzyMatches.size() == 1) {
            Lender match = fuzzyMatches.get(0);
            issues.add(new ImportIssue("FUZZY_LENDER",
                    "'" + raw + "' matched existing lender '" + match.getName() + "' by loose match — please confirm"));
            return match;
        }
        if (fuzzyMatches.size() > 1) {
            issues.add(new ImportIssue("AMBIGUOUS_LENDER",
                    "'" + raw + "' loosely matches " + fuzzyMatches.size() + " existing lenders — pick one manually"));
            return null;
        }

        // No match at all — same treatment as a new company or product: not
        // ambiguous, just new. Auto-created at commit without flagging the
        // row, so a cold-start import (no lenders known yet) doesn't turn
        // nearly every row into NEEDS_REVIEW. The real ambiguity this
        // resolver flags is a *variant* of a lender we already know about.
        return null;
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }

    public static String normalize(String s) {
        return s == null ? "" : s.trim().toLowerCase().replaceAll("\\s+", " ");
    }

    private static String normalizeAggressive(String s) {
        return s == null ? "" : s.toLowerCase().replaceAll("[^a-z0-9]", "");
    }
}
