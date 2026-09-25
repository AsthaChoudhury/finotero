package com.finotero.domain.service.importing;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;

// One spreadsheet row after header-driven extraction, before any DB
// matching/resolution happens. Plain data carrier, not persisted directly —
// ImportServiceImpl turns this into an ImportRow entity.
public class ParsedRow {
    public String sheetName;
    public int rowNumber;
    public final Map<String, String> rawByHeader = new LinkedHashMap<>();

    public String companyNameRaw;
    public BigDecimal amountRequested;
    public String fiPlanRaw;
    public LocalDate loginDate;
    public String productRaw;
    public String lenderRaw;
    public String statusRaw;
    public LocalDate decisionDate;
    public LocalDate renewalDate;
    public String renewalStatus;
    public BigDecimal loggedAmount;
    public BigDecimal sanctionedAmount;
    public BigDecimal disbursedAmount;
    public String nextAction;
    public LocalDate nextActionDate;
    public String remarks;
    public String remarksLender;
    public BigDecimal mandateFeePct;
    public String assignedRaw;
    public String referredByRaw;
}
