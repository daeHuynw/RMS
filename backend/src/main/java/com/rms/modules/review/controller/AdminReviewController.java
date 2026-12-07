package com.rms.modules.review.controller;

import com.rms.modules.review.dto.ReviewDtos.ReplyRequest;
import com.rms.modules.review.dto.ReviewDtos.ReviewResponse;
import com.rms.modules.review.dto.ReviewDtos.VisibilityRequest;
import com.rms.modules.review.service.ReviewService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Validated
@RequestMapping("/api/v1/admin/reviews")
public class AdminReviewController {

    private final ReviewService reviews;

    public AdminReviewController(ReviewService reviews) {
        this.reviews = reviews;
    }

    @GetMapping
    public List<ReviewResponse> list() {
        return reviews.listForAdmin();
    }

    @PatchMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void setVisibility(@PathVariable Long id, @Valid @RequestBody VisibilityRequest request) {
        reviews.setHidden(id, request.hidden());
    }

    @PutMapping("/{id}/reply")
    public ReviewResponse reply(@PathVariable Long id, @Valid @RequestBody ReplyRequest request) {
        return reviews.reply(id, request.reply());
    }
}
