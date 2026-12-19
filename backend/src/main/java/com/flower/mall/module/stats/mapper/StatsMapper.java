package com.flower.mall.module.stats.mapper;

import com.flower.mall.module.stats.dto.CategorySalesRow;
import com.flower.mall.module.stats.dto.OrderStatusRow;
import com.flower.mall.module.stats.dto.SalesTrendRow;
import com.flower.mall.module.stats.dto.StaffCompletionRow;
import com.flower.mall.module.stats.dto.TopProductRow;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Mapper
public interface StatsMapper {

    @Select("""
            <script>
            SELECT COALESCE(SUM(pay_amount), 0)
            FROM shop_order
            WHERE deleted_at IS NULL
              AND status IN ('PAID', 'FULFILLING', 'COMPLETED', 'AFTER_SALE')
              <if test="start != null">AND COALESCE(paid_at, created_at) &gt;= #{start}</if>
              <if test="end != null">AND COALESCE(paid_at, created_at) &lt; #{end}</if>
            </script>
            """)
    BigDecimal totalSales(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

    @Select("""
            SELECT COALESCE(SUM(pay_amount), 0)
            FROM shop_order
            WHERE deleted_at IS NULL
              AND status IN ('PAID', 'FULFILLING', 'COMPLETED', 'AFTER_SALE')
              AND CAST(COALESCE(paid_at, created_at) AS DATE) = CURRENT_DATE
            """)
    BigDecimal todaySales();

    @Select("""
            <script>
            SELECT COUNT(*) FROM shop_order
            WHERE deleted_at IS NULL
              <if test="start != null">AND created_at &gt;= #{start}</if>
              <if test="end != null">AND created_at &lt; #{end}</if>
            </script>
            """)
    long totalOrders(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

    @Select("SELECT COUNT(*) FROM shop_order WHERE deleted_at IS NULL AND CAST(created_at AS DATE) = CURRENT_DATE")
    long todayOrders();

    @Select("""
            <script>
            SELECT COUNT(*) FROM shop_order
            WHERE deleted_at IS NULL AND status = 'PAID'
              <if test="start != null">AND created_at &gt;= #{start}</if>
              <if test="end != null">AND created_at &lt; #{end}</if>
            </script>
            """)
    long pendingFulfillment(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

    @Select("""
            SELECT COUNT(*) FROM product
            WHERE deleted_at IS NULL AND status = 'ON_SALE' AND stock < #{threshold}
            """)
    long lowStockProducts(@Param("threshold") int threshold);

    @Select("""
            SELECT COUNT(*) FROM product
            WHERE deleted_at IS NULL AND status = 'ON_SALE' AND stock >= #{threshold}
            """)
    long overstockProducts(@Param("threshold") int threshold);

    @Select("SELECT COUNT(*) FROM product WHERE deleted_at IS NULL AND status = 'ON_SALE'")
    long onSaleProducts();

    @Select("""
            SELECT COUNT(*) FROM product
            WHERE deleted_at IS NULL AND status = 'ON_SALE' AND stock <= 0
            """)
    long outOfStockProducts();

    @Select("SELECT COUNT(*) FROM sys_user WHERE deleted_at IS NULL AND role = 'CUSTOMER'")
    long customerCount();

    @Select("SELECT COUNT(*) FROM review WHERE status = 'VISIBLE'")
    long totalReviews();

    @Select("SELECT COALESCE(AVG(rating), 0) FROM review WHERE status = 'VISIBLE'")
    BigDecimal averageRating();

    @Select("""
            <script>
            SELECT CAST(COALESCE(paid_at, created_at) AS DATE) AS stat_date,
                   COALESCE(SUM(pay_amount), 0) AS amount,
                   COUNT(*) AS order_count
            FROM shop_order
            WHERE deleted_at IS NULL
              AND status IN ('PAID', 'FULFILLING', 'COMPLETED', 'AFTER_SALE')
              <if test="start != null">AND COALESCE(paid_at, created_at) &gt;= #{start}</if>
              <if test="end != null">AND COALESCE(paid_at, created_at) &lt; #{end}</if>
            GROUP BY CAST(COALESCE(paid_at, created_at) AS DATE)
            ORDER BY stat_date
            </script>
            """)
    List<SalesTrendRow> selectSalesTrend(@Param("start") LocalDateTime start,
                                         @Param("end") LocalDateTime end);

    @Select("""
            <script>
            SELECT p.category AS category,
                   COALESCE(SUM(oi.subtotal), 0) AS amount,
                   COALESCE(SUM(oi.quantity), 0) AS quantity
            FROM order_item oi
            JOIN shop_order o ON oi.order_id = o.id
            JOIN product p ON oi.product_id = p.id
            WHERE o.deleted_at IS NULL
              AND o.status IN ('PAID', 'FULFILLING', 'COMPLETED', 'AFTER_SALE')
              <if test="start != null">AND COALESCE(o.paid_at, o.created_at) &gt;= #{start}</if>
              <if test="end != null">AND COALESCE(o.paid_at, o.created_at) &lt; #{end}</if>
            GROUP BY p.category
            ORDER BY amount DESC
            </script>
            """)
    List<CategorySalesRow> selectCategorySales(@Param("start") LocalDateTime start,
                                               @Param("end") LocalDateTime end);

    @Select("""
            <script>
            SELECT status, COUNT(*) AS order_count
            FROM shop_order
            WHERE deleted_at IS NULL
              <if test="start != null">AND created_at &gt;= #{start}</if>
              <if test="end != null">AND created_at &lt; #{end}</if>
            GROUP BY status
            </script>
            """)
    List<OrderStatusRow> selectOrderStatusCounts(@Param("start") LocalDateTime start,
                                                 @Param("end") LocalDateTime end);

    @Select("""
            <script>
            SELECT oi.product_id AS product_id,
                   oi.product_name AS product_name,
                   COALESCE(SUM(oi.quantity), 0) AS quantity,
                   COALESCE(SUM(oi.subtotal), 0) AS amount
            FROM order_item oi
            JOIN shop_order o ON oi.order_id = o.id
            WHERE o.deleted_at IS NULL
              AND o.status IN ('PAID', 'FULFILLING', 'COMPLETED', 'AFTER_SALE')
              <if test="start != null">AND COALESCE(o.paid_at, o.created_at) &gt;= #{start}</if>
              <if test="end != null">AND COALESCE(o.paid_at, o.created_at) &lt; #{end}</if>
            GROUP BY oi.product_id, oi.product_name
            ORDER BY quantity DESC
            LIMIT 10
            </script>
            """)
    List<TopProductRow> selectTopProducts(@Param("start") LocalDateTime start,
                                          @Param("end") LocalDateTime end);

    @Select("""
            <script>
            SELECT accepted.operator_id AS staff_id,
                   COALESCE(u.nickname, u.username) AS staff_name,
                   COUNT(DISTINCT signed.order_id) AS completed_orders,
                   COUNT(DISTINCT CASE
                       WHEN signer.role = 'STAFF' AND signer.id = accepted.operator_id
                       THEN signed.order_id
                   END) AS self_signed_orders,
                   COUNT(DISTINCT CASE
                       WHEN signer.role = 'ADMIN'
                       THEN signed.order_id
                   END) AS admin_signed_orders
            FROM fulfillment_record signed
            JOIN (
                SELECT order_id, MIN(id) AS accepted_id
                FROM fulfillment_record
                WHERE node = 'ACCEPTED'
                GROUP BY order_id
            ) first_accepted ON first_accepted.order_id = signed.order_id
            JOIN fulfillment_record accepted ON accepted.id = first_accepted.accepted_id
            JOIN shop_order o ON o.id = signed.order_id AND o.deleted_at IS NULL
            JOIN sys_user u ON u.id = accepted.operator_id AND u.deleted_at IS NULL AND u.role = 'STAFF'
            LEFT JOIN sys_user signer ON signer.id = signed.operator_id
            WHERE signed.node = 'SIGNED'
              <if test="start != null">AND signed.created_at &gt;= #{start}</if>
              <if test="end != null">AND signed.created_at &lt; #{end}</if>
            GROUP BY accepted.operator_id, u.nickname, u.username
            ORDER BY completed_orders DESC, staff_name ASC
            </script>
            """)
    List<StaffCompletionRow> selectStaffCompletions(@Param("start") LocalDateTime start,
                                                    @Param("end") LocalDateTime end);
}
