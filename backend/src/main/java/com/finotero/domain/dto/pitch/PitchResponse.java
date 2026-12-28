package com.finotero.domain.dto.pitch;

import java.util.List;

public record PitchResponse(Highlights highlights, List<Ask> asks) {
}
