package com.rms.modules.review.repository;

import com.rms.modules.review.entity.DishReview;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DishReviewRepository extends JpaRepository<DishReview, Long> {

    interface RatingSummary {
        Long getMenuItemId();

        Double getAverage();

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

        java.time.Instant getCreatedAt();
    }

    interface ReviewableRow {
        Long getOrderId();

        String getOrderNumber();

        Long getMenuItemId();

        String getMenuItemName();

        java.time.Instant getOrderedAt();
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
            select r.id as id, r.menuItemId as menuItemId, m.name as menuItemName,
                   r.userId as userId, u.fullName as userName, r.orderId as orderId,
                   r.rating as rating, r.comment as comment, r.hidden as hidden, r.createdAt as createdAt
            from DishReview r, MenuItem m, User u
            where m.id = r.menuItemId and u.id = r.userId
              and r.menuItemId = :menuItemId and r.hidden = false
            order by r.createdAt desc, r.id desc
            """)
    List<ReviewRow> findVisibleByMenuItem(@Param("menuItemId") Long menuItemId);

    @Query("""
            select r.id as id, r.menuItemId as menuItemId, m.name as menuItemName,
                   r.userId as userId, u.fullName as userName, r.orderId as orderId,
                   r.rating as rating, r.comment as comment, r.hidden as hidden, r.createdAt as createdAt
            from DishReview r, MenuItem m, User u
            where m.id = r.menuItemId and u.id = r.userId
            order by r.createdAt desc, r.id desc
            """)
    List<ReviewRow> findAllForAdmin();

    @Query("""
            select r.id as id, r.menuItemId as menuItemId, m.name as menuItemName,
                   r.userId as userId, u.fullName as userName, r.orderId as orderId,
                   r.rating as rating, r.comment as comment, r.hidden as hidden, r.createdAt as createdAt
            from DishReview r, MenuItem m, User u
            where m.id = r.menuItemId and u.id = r.userId and r.id = :id
            """)
    java.util.Optional<ReviewRow> findRowById(@Param("id") Long id);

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
