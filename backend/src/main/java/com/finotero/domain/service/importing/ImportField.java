package com.finotero.domain.service.importing;

// Logical fields the parser looks for in a sheet's header row, independent
// of which exact column names "Tech dump" vs "Aug26" happen to use.
public enum ImportField {
    COMPANY_NAME,
    AMOUNT_REQUESTED,
    FI_PLAN,
    LOGIN_DATE,
    PRODUCT,
    LENDER,
    STATUS,
    DECISION_DATE,
    RENEWAL_DATE,
    RENEWAL_STATUS,
    LOGGED_AMOUNT,
    SANCTIONED_AMOUNT,
    DISBURSED_AMOUNT,
    NEXT_ACTION,
    NEXT_ACTION_DATE,
    REMARKS,
    REMARKS_LENDER,
    MANDATE_FEE_PCT,
    ASSIGNED,
    REFERRED_BY
}
