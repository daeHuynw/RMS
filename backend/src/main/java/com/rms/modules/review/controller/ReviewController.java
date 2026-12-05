package com.rms.modules.review.controller;

import com.rms.modules.review.dto.ReviewDtos.CreateRequest;
import com.rms.modules.review.dto.ReviewDtos.RatingResponse;
import com.rms.modules.review.dto.ReviewDtos.ReviewResponse;
import com.rms.modules.review.dto.ReviewDtos.ReviewableItem;
import com.rms.modules.review.service.ReviewService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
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

    @GetMapping("/api/v1/menu/items/{menuItemId}/reviews")
    public List<ReviewResponse> forMenuItem(@PathVariable Long menuItemId) {
        return reviews.forMenuItem(menuItemId);
    }

    @GetMapping("/api/v1/reviews/reviewable")
    public List<ReviewableItem> reviewable(Authentication authentication) {
        return reviews.reviewable((Long) authentication.getPrincipal());
    }

    @PostMapping("/api/v1/reviews")
    @ResponseStatus(HttpStatus.CREATED)
    public ReviewResponse create(@Valid @RequestBody CreateRequest request, Authentication authentication) {
        return reviews.create((Long) authentication.getPrincipal(), request);
    }
}
