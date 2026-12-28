package com.finotero.domain.dto.companyprospect;

import java.util.UUID;

public record CompanyProspectResponse(UUID id, String name, String kind, String note) {
}
