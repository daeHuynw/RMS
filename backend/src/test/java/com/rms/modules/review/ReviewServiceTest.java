package com.rms.modules.review;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.rms.exception.ApiException;
import com.rms.modules.audit.service.AuditService;
import com.rms.modules.menu.repository.MenuItemRepository;
import com.rms.modules.review.dto.ReviewDtos.CreateRequest;
import com.rms.modules.review.dto.ReviewDtos.ReviewResponse;
import com.rms.modules.review.entity.DishReview;
import com.rms.modules.review.repository.DishReviewRepository;
import com.rms.modules.review.repository.DishReviewRepository.ReviewRow;
import com.rms.modules.review.service.ReviewService;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

class ReviewServiceTest {

    private static final long USER = 20L;
    private static final long ORDER = 7L;
    private static final long ITEM = 3L;

    private DishReviewRepository reviews;
    private MenuItemRepository menuItems;
    private AuditService audit;
    private ReviewService service;

    @BeforeEach
    void setUp() {
        reviews = mock(DishReviewRepository.class);
        menuItems = mock(MenuItemRepository.class);
        audit = mock(AuditService.class);
        service = new ReviewService(reviews, menuItems, audit);
    }

    @Test
    void cannotReviewADishFromAnOrderThatIsNotPaidOrNotYours() {
        when(reviews.countItemInCustomersCompletedOrder(USER, ORDER, ITEM)).thenReturn(0L);

        assertThatThrownBy(() -> service.create(USER, new CreateRequest(ORDER, ITEM, 5, "Ngon")))
                .isInstanceOfSatisfying(ApiException.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
                    assertThat(ex.getCode()).isEqualTo("REVIEW_NOT_ALLOWED");
                });
        verify(reviews, never()).saveAndFlush(any());
    }

    @Test
    void cannotReviewTheSameDishTwiceForOneOrder() {
        when(reviews.countItemInCustomersCompletedOrder(USER, ORDER, ITEM)).thenReturn(1L);
        when(reviews.existsByUserIdAndOrderIdAndMenuItemId(USER, ORDER, ITEM)).thenReturn(true);

        assertThatThrownBy(() -> service.create(USER, new CreateRequest(ORDER, ITEM, 4, null)))
                .isInstanceOfSatisfying(ApiException.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(ex.getCode()).isEqualTo("ALREADY_REVIEWED");
                });
        verify(reviews, never()).saveAndFlush(any());
    }

    @Test
    void eligibleCustomerCanReviewAndBlankCommentIsStoredAsNull() {
        when(reviews.countItemInCustomersCompletedOrder(USER, ORDER, ITEM)).thenReturn(1L);
        when(reviews.existsByUserIdAndOrderIdAndMenuItemId(USER, ORDER, ITEM)).thenReturn(false);
        when(reviews.saveAndFlush(any(DishReview.class))).thenAnswer(inv -> {
            DishReview r = inv.getArgument(0);
            ReflectionTestUtils.setField(r, "id", 99L);
            return r;
        });
        ReviewRow row = mock(ReviewRow.class);
        when(row.getId()).thenReturn(99L);
        when(row.getRating()).thenReturn(5);
        when(reviews.findRowById(99L)).thenReturn(Optional.of(row));

        ReviewResponse response = service.create(USER, new CreateRequest(ORDER, ITEM, 5, "   "));

        assertThat(response.id()).isEqualTo(99L);

        ArgumentCaptor<DishReview> saved = ArgumentCaptor.forClass(DishReview.class);
        verify(reviews).saveAndFlush(saved.capture());
        assertThat(saved.getValue().getRating()).isEqualTo(5);
        assertThat(saved.getValue().getComment()).isNull();
        assertThat(saved.getValue().getUserId()).isEqualTo(USER);
    }

    @Test
    void reviewsOfAnUnknownDishAreNotFound() {
        when(menuItems.existsById(ITEM)).thenReturn(false);

        assertThatThrownBy(() -> service.forMenuItem(ITEM))
                .isInstanceOfSatisfying(ApiException.class,
                        ex -> assertThat(ex.getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void adminHidingAReviewIsAudited() {
        DishReview review = new DishReview(ITEM, USER, ORDER, 1, "spam");
        when(reviews.findById(5L)).thenReturn(Optional.of(review));

        service.setHidden(5L, true);

        assertThat(review.isHidden()).isTrue();
        verify(audit).record("REVIEW_HIDDEN", "DISH_REVIEW", "5", null);
    }
}
