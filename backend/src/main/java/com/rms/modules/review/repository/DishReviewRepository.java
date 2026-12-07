package com.rms.modules.review.repository;

import com.rms.modules.review.entity.DishReview;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DishReviewRepository extends JpaRepository<DishReview, Long> {

    String ROW_SELECT = """
            select r.id as id, r.menuItemId as menuItemId, m.name as menuItemName,
                   r.userId as userId, u.fullName as userName, r.orderId as orderId,
                   r.rating as rating, r.comment as comment, r.hidden as hidden,
                   r.adminReply as adminReply, r.repliedAt as repliedAt, r.createdAt as createdAt
            from DishReview r, MenuItem m, User u
            where m.id = r.menuItemId and u.id = r.userId
            """;

    String VISIBLE_FOR_ITEM = " and r.menuItemId = :menuItemId and r.hidden = false ";

    String COUNT_VISIBLE_FOR_ITEM =
            "select count(r) from DishReview r where r.menuItemId = :menuItemId and r.hidden = false";

    interface RatingSummary {
        Long getMenuItemId();

        Double getAverage();

        Long getCount();
    }

    interface StarCount {
        Integer getRating();

        Long getCount();
    }

    interface ReviewRow {
        Long getId();

        Long getMenuItemId();

        String getMenuItemName();

        Long getUserId();

        String getUserName();

        Long getOrderId();

        Integer getRating();

        String getComment();

        Boolean getHidden();

        String getAdminReply();

        Instant getRepliedAt();

        Instant getCreatedAt();
    }

    interface ReviewableRow {
        Long getOrderId();

        String getOrderNumber();

        Long getMenuItemId();

        String getMenuItemName();

        Instant getOrderedAt();
    }

    boolean existsByUserIdAndOrderIdAndMenuItemId(Long userId, Long orderId, Long menuItemId);

    @Query("""
            select r.menuItemId as menuItemId, avg(r.rating) as average, count(r) as count
            from DishReview r
            where r.hidden = false
            group by r.menuItemId
            """)
    List<RatingSummary> summarizeVisible();

    @Query("""
            select r.rating as rating, count(r) as count
            from DishReview r
            where r.menuItemId = :menuItemId and r.hidden = false
            group by r.rating
            """)
    List<StarCount> countStars(@Param("menuItemId") Long menuItemId);

    @Query(value = ROW_SELECT + VISIBLE_FOR_ITEM + "order by r.createdAt desc, r.id desc",
            countQuery = COUNT_VISIBLE_FOR_ITEM)
    Page<ReviewRow> findVisibleNewest(@Param("menuItemId") Long menuItemId, Pageable pageable);

    @Query(value = ROW_SELECT + VISIBLE_FOR_ITEM + "order by r.rating desc, r.createdAt desc, r.id desc",
            countQuery = COUNT_VISIBLE_FOR_ITEM)
    Page<ReviewRow> findVisibleHighest(@Param("menuItemId") Long menuItemId, Pageable pageable);

    @Query(value = ROW_SELECT + VISIBLE_FOR_ITEM + "order by r.rating asc, r.createdAt desc, r.id desc",
            countQuery = COUNT_VISIBLE_FOR_ITEM)
    Page<ReviewRow> findVisibleLowest(@Param("menuItemId") Long menuItemId, Pageable pageable);

    @Query(ROW_SELECT + " order by r.createdAt desc, r.id desc")
    List<ReviewRow> findAllForAdmin();

    @Query(ROW_SELECT + " and r.userId = :userId order by r.createdAt desc, r.id desc")
    List<ReviewRow> findMine(@Param("userId") Long userId);

    @Query(ROW_SELECT + " and r.id = :id")
    Optional<ReviewRow> findRowById(@Param("id") Long id);

    @Query("""
            select count(i)
            from OrderItem i join i.order o
            where o.id = :orderId and o.user.id = :userId
              and o.status = com.rms.modules.order.entity.OrderStatus.COMPLETED
              and i.menuItem.id = :menuItemId
              and i.status <> com.rms.modules.order.entity.OrderItemStatus.CANCELLED
            """)
    long countItemInCustomersCompletedOrder(
            @Param("userId") Long userId,
            @Param("orderId") Long orderId,
            @Param("menuItemId") Long menuItemId);

    @Query("""
            select distinct o.id as orderId, o.orderNumber as orderNumber,
                   i.menuItem.id as menuItemId, i.itemName as menuItemName, o.createdAt as orderedAt
            from OrderItem i join i.order o
            where o.user.id = :userId
              and o.status = com.rms.modules.order.entity.OrderStatus.COMPLETED
              and i.status <> com.rms.modules.order.entity.OrderItemStatus.CANCELLED
              and not exists (
                  select 1 from DishReview r
                  where r.userId = :userId and r.orderId = o.id and r.menuItemId = i.menuItem.id)
            order by o.createdAt desc
            """)
    List<ReviewableRow> findReviewable(@Param("userId") Long userId);
}
