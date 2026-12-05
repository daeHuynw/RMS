package com.rms.modules.review.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public final class ReviewDtos {

    private ReviewDtos() {
    }

    public record CreateRequest(
            @NotNull Long orderId,
            @NotNull Long menuItemId,
            @NotNull @Min(1) @Max(5) Integer rating,
            @Size(max = 1000) String comment) {
    }

    public record VisibilityRequest(@NotNull Boolean hidden) {
    }

    public record RatingResponse(Long menuItemId, double average, long count) {
    }

    public record ReviewResponse(
            Long id,
            Long menuItemId,
            String menuItemName,
            String reviewerName,
            Long orderId,
            int rating,
            String comment,
            boolean hidden,
            Instant createdAt) {
    }

    public record ReviewableItem(
            Long orderId,
            String orderNumber,
            Long menuItemId,
            String menuItemName,
            Instant orderedAt) {
    }
}
