package com.rms.modules.review.controller;

import com.rms.modules.review.dto.ReviewDtos.CreateRequest;
import com.rms.modules.review.dto.ReviewDtos.RatingDetail;
import com.rms.modules.review.dto.ReviewDtos.RatingResponse;
import com.rms.modules.review.dto.ReviewDtos.ReviewPage;
import com.rms.modules.review.dto.ReviewDtos.ReviewResponse;
import com.rms.modules.review.dto.ReviewDtos.ReviewableItem;
import com.rms.modules.review.dto.ReviewDtos.UpdateRequest;
import com.rms.modules.review.service.ReviewService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Validated
public class ReviewController {

    private final ReviewService reviews;

    public ReviewController(ReviewService reviews) {
        this.reviews = reviews;
    }

    @GetMapping("/api/v1/menu/ratings")
    public List<RatingResponse> ratings() {
        return reviews.ratings();
    }

    @GetMapping("/api/v1/menu/items/{menuItemId}/rating")
    public RatingDetail ratingDetail(@PathVariable Long menuItemId) {
        return reviews.ratingDetail(menuItemId);
    }

    @GetMapping("/api/v1/menu/items/{menuItemId}/reviews")
    public ReviewPage forMenuItem(
            @PathVariable Long menuItemId,
            @RequestParam(defaultValue = "newest") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "5") int size) {
        return reviews.forMenuItem(menuItemId, sort, page, size);
    }

    @GetMapping("/api/v1/reviews/reviewable")
    public List<ReviewableItem> reviewable(Authentication authentication) {
        return reviews.reviewable(userId(authentication));
    }

    @GetMapping("/api/v1/reviews/mine")
    public List<ReviewResponse> mine(Authentication authentication) {
        return reviews.mine(userId(authentication));
    }

    @PostMapping("/api/v1/reviews")
    @ResponseStatus(HttpStatus.CREATED)
    public ReviewResponse create(@Valid @RequestBody CreateRequest request, Authentication authentication) {
        return reviews.create(userId(authentication), request);
    }

    @PutMapping("/api/v1/reviews/{id}")
    public ReviewResponse update(
            @PathVariable Long id, @Valid @RequestBody UpdateRequest request, Authentication authentication) {
        return reviews.update(userId(authentication), id, request);
    }

    @DeleteMapping("/api/v1/reviews/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id, Authentication authentication) {
        reviews.delete(userId(authentication), id);
    }

    private static Long userId(Authentication authentication) {
        return (Long) authentication.getPrincipal();
    }
}
