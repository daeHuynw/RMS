package com.rms.common;

import com.rms.exception.ApiException;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

/**
 * Một trang kết quả cho các danh sách quản trị (đơn, đặt bàn, người dùng, audit).
 *
 * <p>{@code from}/{@code to} là thứ tự 1-based của dòng đầu/cuối trên trang, để giao diện hiện
 * "Hiển thị 21–40 / 156" mà không phải tự tính lại.
 */
public record PageResponse<T>(List<T> items, int page, int size, long total, int totalPages, long from, long to) {

    /** Cỡ trang giao diện cho chọn. Giới hạn cứng để một request không kéo cả bảng. */
    public static final Set<Integer> SIZES = Set.of(10, 20, 50, 100);

    /**
     * Tạo Pageable từ tham số người dùng gửi lên.
     *
     * @param sorts khoá sắp xếp công khai → tên field của entity. Chỉ các khoá trong map được chấp nhận,
     *              nên người dùng không thể sắp xếp theo field tuỳ ý (vd passwordHash).
     */
    public static Pageable request(int page, int size, String sort, String direction, Map<String, String> sorts) {
        if (page < 0 || !SIZES.contains(size)) {
            throw ApiException.badRequest("INVALID_PAGE", "page must be >= 0 and size one of 10, 20, 50, 100");
        }
        String field = sorts.get(sort);
        Sort.Direction dir = switch (direction == null ? "" : direction.toLowerCase()) {
            case "asc" -> Sort.Direction.ASC;
            case "desc" -> Sort.Direction.DESC;
            default -> null;
        };
        if (field == null || dir == null) {
            throw ApiException.badRequest("INVALID_SORT", "sort must be one of " + sorts.keySet() + " and dir asc or desc");
        }
        // id là khoá phụ: các dòng cùng giá trị sắp xếp vẫn có thứ tự cố định giữa các trang.
        return PageRequest.of(page, size, Sort.by(dir, field).and(Sort.by(dir, "id")));
    }

    public static <E, T> PageResponse<T> of(Page<E> page, Function<? super E, ? extends T> mapper) {
        return of(page, page.getContent().stream().<T>map(mapper).toList());
    }

    /** Dùng khi nội dung trang được nạp lại bằng câu truy vấn khác (vd kèm fetch join). */
    public static <T> PageResponse<T> of(Page<?> page, List<T> items) {
        long first = (long) page.getNumber() * page.getSize();
        return new PageResponse<>(
                items,
                page.getNumber(),
                page.getSize(),
                page.getTotalElements(),
                page.getTotalPages(),
                items.isEmpty() ? 0 : first + 1,
                first + items.size());
    }
}
