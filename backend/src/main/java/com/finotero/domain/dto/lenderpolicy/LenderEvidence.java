package com.finotero.domain.dto.lenderpolicy;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * What one past file says about a lender. For a customer the caller cannot see, the name and dates are left out, and
 * amounts are only ever a range.
 */
public record LenderEvidence(
        UUID lenderId,
        /** The file is for the customer being matched. */
        boolean sameCustomer,
        /** Null when the caller cannot see that customer. */
        String customerName,
        String businessType,
        UUID productId,
        Outcome outcome,
        boolean pastLogin,
        List<String> declineReasons,
        /** Only for the customer being matched. */
        LocalDate decidedOn,
        /** Crore. Set only when the lender agreed to lend. The last range has no upper end. */
        Integer ticketFrom,
        Integer ticketTo) {

    public enum Outcome {
        /** Terms were issued, or money was paid out. */
        WON, DECLINED, LIVE, HOLD, CUSTOMER_DROPPED
    }
}
