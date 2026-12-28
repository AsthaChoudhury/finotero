package com.finotero.domain.dto.lenderplan;

import java.util.List;

public record LenderPlanImportResponse(int imported, int alreadyThere, List<String> unmatched) {
}
