package com.rms.modules.review.service;

import com.rms.exception.ApiException;
import com.rms.modules.audit.service.AuditService;
import com.rms.modules.menu.repository.MenuItemRepository;
import com.rms.modules.review.dto.ReviewDtos.CreateRequest;
import com.rms.modules.review.dto.ReviewDtos.RatingResponse;
import com.rms.modules.review.dto.ReviewDtos.ReviewResponse;
import com.rms.modules.review.dto.ReviewDtos.ReviewableItem;
import com.rms.modules.review.entity.DishReview;
import com.rms.modules.review.repository.DishReviewRepository;
import com.rms.modules.review.repository.DishReviewRepository.ReviewRow;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReviewService {

    private final DishReviewRepository reviews;
    private final MenuItemRepository menuItems;
    private final AuditService audit;

    public ReviewService(DishReviewRepository reviews, MenuItemRepository menuItems, AuditService audit) {
        this.reviews = reviews;
        this.menuItems = menuItems;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public List<RatingResponse> ratings() {
        return reviews.summarizeVisible().stream()
                .map(s -> new RatingResponse(s.getMenuItemId(), round1(s.getAverage()), s.getCount()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ReviewResponse> forMenuItem(Long menuItemId) {
        if (!menuItems.existsById(menuItemId)) {
            throw ApiException.notFound("Menu item not found");
        }
        return reviews.findVisibleByMenuItem(menuItemId).stream().map(ReviewService::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<ReviewableItem> reviewable(Long userId) {
        return reviews.findReviewable(userId).stream()
                .map(r -> new ReviewableItem(
                        r.getOrderId(), r.getOrderNumber(), r.getMenuItemId(), r.getMenuItemName(), r.getOrderedAt()))
                .toList();
    }

    @Transactional
    public ReviewResponse create(Long userId, CreateRequest request) {
        if (reviews.countItemInCustomersCompletedOrder(userId, request.orderId(), request.menuItemId()) == 0) {
            throw new ApiException(HttpStatus.FORBIDDEN, "REVIEW_NOT_ALLOWED",
                    "You can only review dishes from your own paid orders");
        }
        if (reviews.existsByUserIdAndOrderIdAndMenuItemId(userId, request.orderId(), request.menuItemId())) {
            throw ApiException.conflict("ALREADY_REVIEWED", "You have already reviewed this dish for this order");
        }
        DishReview saved = reviews.saveAndFlush(new DishReview(
                request.menuItemId(), userId, request.orderId(), request.rating(), clean(request.comment())));
        return reviews.findRowById(saved.getId()).map(ReviewService::toResponse).orElseThrow();
    }

    @Transactional(readOnly = true)
    public List<ReviewResponse> listForAdmin() {
        return reviews.findAllForAdmin().stream().map(ReviewService::toResponse).toList();
    }

    @Transactional
    public void setHidden(Long reviewId, boolean hidden) {
        DishReview review = reviews.findById(reviewId)
                .orElseThrow(() -> ApiException.notFound("Review not found"));
        review.setHidden(hidden);
        audit.record(hidden ? "REVIEW_HIDDEN" : "REVIEW_SHOWN", "DISH_REVIEW", String.valueOf(reviewId), null);
    }

    static double round1(Double value) {
        return value == null ? 0.0 : Math.round(value * 10.0) / 10.0;
    }

    private static String clean(String comment) {
        if (comment == null) {
            return null;
        }
        String trimmed = comment.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static ReviewResponse toResponse(ReviewRow r) {
        return new ReviewResponse(
                r.getId(), r.getMenuItemId(), r.getMenuItemName(), r.getUserName(), r.getOrderId(),
                r.getRating(), r.getComment(), Boolean.TRUE.equals(r.getHidden()), r.getCreatedAt());
    }
}
