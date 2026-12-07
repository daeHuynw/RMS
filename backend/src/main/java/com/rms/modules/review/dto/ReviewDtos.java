package com.rms.modules.review.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

public final class ReviewDtos {

    private ReviewDtos() {
    }

    public record CreateRequest(
            @NotNull Long orderId,
            @NotNull Long menuItemId,
            @NotNull @Min(1) @Max(5) Integer rating,
            @Size(max = 1000) String comment) {
    }

    public record UpdateRequest(
            @NotNull @Min(1) @Max(5) Integer rating,
            @Size(max = 1000) String comment) {
    }

    public record VisibilityRequest(@NotNull Boolean hidden) {
    }

    public record ReplyRequest(@Size(max = 1000) String reply) {
    }

    public record RatingResponse(Long menuItemId, double average, long count) {
    }

    public record RatingDetail(Long menuItemId, double average, long count, List<Long> stars) {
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
            String adminReply,
            Instant repliedAt,
            Instant createdAt) {
    }

    public record ReviewPage(List<ReviewResponse> items, int page, int size, long total, boolean hasMore) {
    }

    public record ReviewableItem(
            Long orderId,
            String orderNumber,
            Long menuItemId,
            String menuItemName,
            Instant orderedAt) {
    }
}
