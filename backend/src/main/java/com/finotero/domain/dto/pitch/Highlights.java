package com.finotero.domain.dto.pitch;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.util.List;
import java.util.Map;

/**
 * What the team chose for a customer's one-pager. Picks are null until someone chooses. The version is the one the
 * change was made on, 0 when nothing was saved yet.
 */
public record Highlights(
        @Size(max = 100) List<@NotNull @Valid Pick> picks,
        @NotNull @Size(max = 200) List<@NotNull @Pattern(regexp = KEY) String> seen,
        @NotNull Map<@Pattern(regexp = "equity|target|promoters|customers|concentration|orderbook|scale") String,
                @NotNull @Valid Fact> facts,
        @NotNull @Size(max = 40) List<@NotNull @Valid Other> others,
        @NotNull @Size(max = 40) List<@NotNull @Valid Section> sections,
        @NotNull @Size(max = 3) List<@NotNull @Valid Contact> contacts,
        @NotNull @PositiveOrZero Long version) {

    static final String KEY = "[A-Za-z0-9_-]{1,60}";

    /** Top ones are shown as large figures. */
    public record Pick(@NotNull @Pattern(regexp = KEY) String key, boolean top) {
    }

    public record Fact(@NotBlank @Size(max = 240) String text, @Size(max = 24) String big) {
    }

    public record Other(@NotNull @Pattern(regexp = KEY) String id, @Size(max = 60) String label,
            @NotBlank @Size(max = 240) String text, @Size(max = 24) String big) {
    }

    public record Section(@NotBlank @Size(max = 80) String title, @NotBlank @Size(max = 1500) String lines) {
    }

    public record Contact(@NotBlank @Size(max = 80) String name, @Size(max = 30) String phone,
            @Size(max = 120) String email) {
    }

    public static Highlights none() {
        return new Highlights(null, List.of(), Map.of(), List.of(), List.of(), List.of(), 0L);
    }
}
