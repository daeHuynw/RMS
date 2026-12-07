package com.rms.modules.review.service;

import com.rms.exception.ApiException;
import com.rms.modules.audit.service.AuditService;
import com.rms.modules.menu.repository.MenuItemRepository;
import com.rms.modules.review.dto.ReviewDtos.CreateRequest;
import com.rms.modules.review.dto.ReviewDtos.RatingDetail;
import com.rms.modules.review.dto.ReviewDtos.RatingResponse;
import com.rms.modules.review.dto.ReviewDtos.ReviewPage;
import com.rms.modules.review.dto.ReviewDtos.ReviewResponse;
import com.rms.modules.review.dto.ReviewDtos.ReviewableItem;
import com.rms.modules.review.dto.ReviewDtos.UpdateRequest;
import com.rms.modules.review.entity.DishReview;
import com.rms.modules.review.repository.DishReviewRepository;
import com.rms.modules.review.repository.DishReviewRepository.ReviewRow;
import com.rms.modules.review.repository.DishReviewRepository.StarCount;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReviewService {

    public static final int MAX_PAGE_SIZE = 20;

    private final DishReviewRepository reviews;
    private final MenuItemRepository menuItems;
    private final AuditService audit;
    private final Clock clock;

    @Autowired
    public ReviewService(DishReviewRepository reviews, MenuItemRepository menuItems, AuditService audit) {
        this(reviews, menuItems, audit, Clock.systemUTC());
    }

    public ReviewService(DishReviewRepository reviews, MenuItemRepository menuItems, AuditService audit, Clock clock) {
        this.reviews = reviews;
        this.menuItems = menuItems;
        this.audit = audit;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<RatingResponse> ratings() {
        return reviews.summarizeVisible().stream()
                .map(s -> new RatingResponse(s.getMenuItemId(), round1(s.getAverage()), s.getCount()))
                .toList();
    }

    @Transactional(readOnly = true)
    public RatingDetail ratingDetail(Long menuItemId) {
        requireMenuItem(menuItemId);
        List<Long> stars = new ArrayList<>(Collections.nCopies(5, 0L));
        long count = 0;
        long sum = 0;
        for (StarCount row : reviews.countStars(menuItemId)) {
            int rating = row.getRating();
            long n = row.getCount();
            stars.set(rating - 1, n);
            count += n;
            sum += rating * n;
        }
        double average = count == 0 ? 0.0 : round1((double) sum / count);
        return new RatingDetail(menuItemId, average, count, stars);
    }

    @Transactional(readOnly = true)
    public ReviewPage forMenuItem(Long menuItemId, String sort, int page, int size) {
        requireMenuItem(menuItemId);
        if (page < 0 || size < 1 || size > MAX_PAGE_SIZE) {
            throw ApiException.badRequest("INVALID_PAGE", "page must be >= 0 and size between 1 and " + MAX_PAGE_SIZE);
        }
        Pageable pageable = PageRequest.of(page, size);
        Page<ReviewRow> rows = switch (sort == null ? "newest" : sort) {
            case "newest" -> reviews.findVisibleNewest(menuItemId, pageable);
            case "highest" -> reviews.findVisibleHighest(menuItemId, pageable);
            case "lowest" -> reviews.findVisibleLowest(menuItemId, pageable);
            default -> throw ApiException.badRequest("INVALID_SORT", "sort must be newest, highest or lowest");
        };
        return new ReviewPage(
                rows.getContent().stream().map(ReviewService::toResponse).toList(),
                page, size, rows.getTotalElements(), rows.hasNext());
    }

    @Transactional(readOnly = true)
    public List<ReviewableItem> reviewable(Long userId) {
        return reviews.findReviewable(userId).stream()
                .map(r -> new ReviewableItem(
                        r.getOrderId(), r.getOrderNumber(), r.getMenuItemId(), r.getMenuItemName(), r.getOrderedAt()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ReviewResponse> mine(Long userId) {
        return reviews.findMine(userId).stream().map(ReviewService::toResponse).toList();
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
        return row(saved.getId());
    }

    @Transactional
    public ReviewResponse update(Long userId, Long reviewId, UpdateRequest request) {
        DishReview review = ownReview(userId, reviewId);
        review.edit(request.rating(), clean(request.comment()));
        reviews.saveAndFlush(review);
        return row(reviewId);
    }

    @Transactional
    public void delete(Long userId, Long reviewId) {
        reviews.delete(ownReview(userId, reviewId));
    }

    @Transactional(readOnly = true)
    public List<ReviewResponse> listForAdmin() {
        return reviews.findAllForAdmin().stream().map(ReviewService::toResponse).toList();
    }

    @Transactional
    public void setHidden(Long reviewId, boolean hidden) {
        DishReview review = findReview(reviewId);
        review.setHidden(hidden);
        audit.record(hidden ? "REVIEW_HIDDEN" : "REVIEW_SHOWN", "DISH_REVIEW", String.valueOf(reviewId), null);
    }

    @Transactional
    public ReviewResponse reply(Long reviewId, String reply) {
        DishReview review = findReview(reviewId);
        String text = clean(reply);
        review.reply(text, Instant.now(clock));
        reviews.saveAndFlush(review);
        audit.record(text == null ? "REVIEW_REPLY_REMOVED" : "REVIEW_REPLIED",
                "DISH_REVIEW", String.valueOf(reviewId), null);
        return row(reviewId);
    }

    static double round1(Double value) {
        return value == null ? 0.0 : Math.round(value * 10.0) / 10.0;
    }

    private void requireMenuItem(Long menuItemId) {
        if (!menuItems.existsById(menuItemId)) {
            throw ApiException.notFound("Menu item not found");
        }
    }

    private DishReview findReview(Long reviewId) {
        return reviews.findById(reviewId).orElseThrow(() -> ApiException.notFound("Review not found"));
    }

    private DishReview ownReview(Long userId, Long reviewId) {
        DishReview review = findReview(reviewId);
        if (!review.getUserId().equals(userId)) {
            throw ApiException.notFound("Review not found");
        }
        return review;
    }

    private ReviewResponse row(Long reviewId) {
        return reviews.findRowById(reviewId).map(ReviewService::toResponse).orElseThrow();
    }

    private static String clean(String text) {
        if (text == null) {
            return null;
        }
        String trimmed = text.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static ReviewResponse toResponse(ReviewRow r) {
        return new ReviewResponse(
                r.getId(), r.getMenuItemId(), r.getMenuItemName(), r.getUserName(), r.getOrderId(),
                r.getRating(), r.getComment(), Boolean.TRUE.equals(r.getHidden()),
                r.getAdminReply(), r.getRepliedAt(), r.getCreatedAt());
    }
}
