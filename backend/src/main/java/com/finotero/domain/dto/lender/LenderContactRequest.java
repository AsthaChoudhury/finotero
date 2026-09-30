package com.finotero.domain.dto.lender;

import jakarta.validation.constraints.Email;

// Who to deal with at a lender. Any user may set it: an agent needs an
// address to send a file at all. Commercials and the agreement stay on the
// admin-only LenderRequest.
public record LenderContactRequest(
        String spoc,
        @Email(message = "Invalid email format") String email) {
}
