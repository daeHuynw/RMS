package com.rms.modules.user.repository;

import com.rms.modules.user.entity.User;
import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRepository extends JpaRepository<User, Long>, JpaSpecificationExecutor<User> {

    @EntityGraph(attributePaths = "roles")
    Optional<User> findWithRolesById(Long id);

    /** Khoá dòng user: xếp hàng các thao tác "mỗi khách chỉ được một" (vd đặt bàn chồng giờ). */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.id = :id")
    Optional<User> lockById(@Param("id") Long id);

    Optional<User> findByEmail(String email);

    boolean existsByEmailIgnoreCase(String email);

    /** Bước 2 của AdminUserQueryService.search: nạp vai cho đúng một trang user. */
    @EntityGraph(attributePaths = "roles")
    @Query("select u from User u where u.id in :ids")
    List<User> findWithRolesByIdIn(@Param("ids") Collection<Long> ids);

    @EntityGraph(attributePaths = "roles")
    @Query("select u from User u where u.id = :id")
    Optional<User> findByIdWithRoles(@Param("id") Long id);

    @Query("select count(u) from User u join u.roles r where u.active = true and r.name = 'ADMIN'")
    long countActiveAdmins();

    @EntityGraph(attributePaths = "roles")
    @Query("""
            select distinct u from User u join u.roles r
            where u.active = true and r.name in :roles
            """)
    List<User> findActiveByRoleNames(@Param("roles") List<String> roles);
}
