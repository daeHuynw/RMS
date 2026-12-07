package com.rms.modules.review;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.rms.exception.ApiException;
import com.rms.modules.audit.service.AuditService;
import com.rms.modules.menu.repository.MenuItemRepository;
import com.rms.modules.review.dto.ReviewDtos.CreateRequest;
import com.rms.modules.review.dto.ReviewDtos.RatingDetail;
import com.rms.modules.review.dto.ReviewDtos.ReviewPage;
import com.rms.modules.review.dto.ReviewDtos.ReviewResponse;
import com.rms.modules.review.dto.ReviewDtos.UpdateRequest;
import com.rms.modules.review.entity.DishReview;
import com.rms.modules.review.repository.DishReviewRepository;
import com.rms.modules.review.repository.DishReviewRepository.ReviewRow;
import com.rms.modules.review.repository.DishReviewRepository.StarCount;
import com.rms.modules.review.service.ReviewService;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

class ReviewServiceTest {

    private static final long USER = 20L;
    private static final long ORDER = 7L;
    private static final long ITEM = 3L;
    private static final long OTHER_USER = 21L;
    private static final Instant NOW = Instant.parse("2026-12-05T03:00:00Z");

    private DishReviewRepository reviews;
    private MenuItemRepository menuItems;
    private AuditService audit;
    private ReviewService service;

    @BeforeEach
    void setUp() {
        reviews = mock(DishReviewRepository.class);
        menuItems = mock(MenuItemRepository.class);
        audit = mock(AuditService.class);
        service = new ReviewService(reviews, menuItems, audit, Clock.fixed(NOW, ZoneOffset.UTC));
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

        assertThatThrownBy(() -> service.forMenuItem(ITEM, "newest", 0, 5))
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

    @Test
    void reviewListRejectsUnknownSortAndOversizedPages() {
        when(menuItems.existsById(ITEM)).thenReturn(true);

        assertThatThrownBy(() -> service.forMenuItem(ITEM, "random", 0, 5))
                .isInstanceOfSatisfying(ApiException.class, ex -> assertThat(ex.getCode()).isEqualTo("INVALID_SORT"));
        assertThatThrownBy(() -> service.forMenuItem(ITEM, "newest", 0, 500))
                .isInstanceOfSatisfying(ApiException.class, ex -> assertThat(ex.getCode()).isEqualTo("INVALID_PAGE"));
    }

    @Test
    void highestSortReturnsAPageAndTellsWhetherMoreReviewsExist() {
        when(menuItems.existsById(ITEM)).thenReturn(true);
        ReviewRow row = mock(ReviewRow.class);
        when(row.getId()).thenReturn(1L);
        when(row.getRating()).thenReturn(5);
        when(reviews.findVisibleHighest(ITEM, PageRequest.of(0, 1)))
                .thenReturn(new PageImpl<>(List.of(row), PageRequest.of(0, 1), 3));

        ReviewPage page = service.forMenuItem(ITEM, "highest", 0, 1);

        assertThat(page.items()).extracting(ReviewResponse::rating).containsExactly(5);
        assertThat(page.total()).isEqualTo(3);
        assertThat(page.hasMore()).isTrue();
    }

    @Test
    void ratingDetailCountsEachStarLevelAndAverages() {
        when(menuItems.existsById(ITEM)).thenReturn(true);
        StarCount five = mock(StarCount.class);
        when(five.getRating()).thenReturn(5);
        when(five.getCount()).thenReturn(2L);
        StarCount three = mock(StarCount.class);
        when(three.getRating()).thenReturn(3);
        when(three.getCount()).thenReturn(1L);
        when(reviews.countStars(ITEM)).thenReturn(List.of(five, three));

        RatingDetail detail = service.ratingDetail(ITEM);

        assertThat(detail.stars()).containsExactly(0L, 0L, 1L, 0L, 2L);
        assertThat(detail.count()).isEqualTo(3);
        assertThat(detail.average()).isEqualTo(4.3);
    }

    @Test
    void customerCannotEditOrDeleteSomeoneElsesReview() {
        DishReview review = new DishReview(ITEM, USER, ORDER, 5, "Ngon");
        when(reviews.findById(9L)).thenReturn(Optional.of(review));

        assertThatThrownBy(() -> service.update(OTHER_USER, 9L, new UpdateRequest(1, "chê")))
                .isInstanceOfSatisfying(ApiException.class,
                        ex -> assertThat(ex.getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
        assertThatThrownBy(() -> service.delete(OTHER_USER, 9L))
                .isInstanceOf(ApiException.class);

        assertThat(review.getRating()).isEqualTo(5);
        verify(reviews, never()).delete(any());
    }

    @Test
    void ownerCanEditAndDeleteTheirReview() {
        DishReview review = new DishReview(ITEM, USER, ORDER, 5, "Ngon");
        when(reviews.findById(9L)).thenReturn(Optional.of(review));
        ReviewRow row = mock(ReviewRow.class);
        when(row.getId()).thenReturn(9L);
        when(reviews.findRowById(9L)).thenReturn(Optional.of(row));

        service.update(USER, 9L, new UpdateRequest(3, "  Hơi mặn  "));

        assertThat(review.getRating()).isEqualTo(3);
        assertThat(review.getComment()).isEqualTo("Hơi mặn");

        service.delete(USER, 9L);
        verify(reviews).delete(review);
    }

    @Test
    void adminReplyIsStampedAndABlankReplyRemovesIt() {
        DishReview review = new DishReview(ITEM, USER, ORDER, 2, "Nguội");
        when(reviews.findById(9L)).thenReturn(Optional.of(review));
        ReviewRow row = mock(ReviewRow.class);
        when(row.getId()).thenReturn(9L);
        when(reviews.findRowById(9L)).thenReturn(Optional.of(row));

        service.reply(9L, " Xin lỗi anh/chị, bếp sẽ chú ý hơn ");
        assertThat(review.getAdminReply()).isEqualTo("Xin lỗi anh/chị, bếp sẽ chú ý hơn");
        assertThat(review.getRepliedAt()).isEqualTo(NOW);
        verify(audit).record("REVIEW_REPLIED", "DISH_REVIEW", "9", null);

        service.reply(9L, "   ");
        assertThat(review.getAdminReply()).isNull();
        assertThat(review.getRepliedAt()).isNull();
        verify(audit).record("REVIEW_REPLY_REMOVED", "DISH_REVIEW", "9", null);
    }

    @Test
    void unknownDishHasNoRatingDetail() {
        when(menuItems.existsById(ITEM)).thenReturn(false);

        assertThatThrownBy(() -> service.ratingDetail(ITEM)).isInstanceOf(ApiException.class);
        verifyNoInteractions(reviews);
    }
}
