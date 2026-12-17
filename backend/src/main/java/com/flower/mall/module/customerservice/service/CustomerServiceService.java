package com.flower.mall.module.customerservice.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.flower.mall.common.enums.OrderStatus;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.config.AppProperties;
import com.flower.mall.module.customerservice.dto.ServiceContextRequest;
import com.flower.mall.module.customerservice.dto.ServiceConversationDetailVO;
import com.flower.mall.module.customerservice.dto.ServiceConversationVO;
import com.flower.mall.module.customerservice.dto.ServiceMessageRequest;
import com.flower.mall.module.customerservice.dto.ServiceMessageVO;
import com.flower.mall.module.customerservice.entity.CustomerServiceConversation;
import com.flower.mall.module.customerservice.entity.CustomerServiceMessage;
import com.flower.mall.module.customerservice.mapper.CustomerServiceConversationMapper;
import com.flower.mall.module.customerservice.mapper.CustomerServiceMessageMapper;
import com.flower.mall.module.order.entity.Order;
import com.flower.mall.module.order.entity.OrderItem;
import com.flower.mall.module.order.service.OrderService;
import com.flower.mall.module.product.entity.Product;
import com.flower.mall.module.product.mapper.ProductMapper;
import com.flower.mall.module.user.entity.User;
import com.flower.mall.module.user.mapper.UserMapper;
import com.flower.mall.security.AuthUser;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class CustomerServiceService {

    public static final String ROLE_CUSTOMER = "CUSTOMER";
    public static final String ROLE_STAFF = "STAFF";
    public static final String TYPE_TEXT = "TEXT";
    public static final String TYPE_PRODUCT = "PRODUCT";
    public static final String TYPE_ORDER = "ORDER";

    private final CustomerServiceConversationMapper conversationMapper;
    private final CustomerServiceMessageMapper messageMapper;
    private final UserMapper userMapper;
    private final ProductMapper productMapper;
    private final OrderService orderService;
    private final ObjectMapper objectMapper;
    private final AppProperties properties;

    @Transactional
    public ServiceConversationDetailVO customerDetail(Long userId) {
        CustomerServiceConversation conversation = getOrCreateLocked(userId);
        markCustomerRead(conversation.getId());
        return detail(conversation.getId(), userId);
    }

    @Transactional
    public ServiceConversationDetailVO appendContext(Long userId, ServiceContextRequest request) {
        CustomerServiceConversation conversation = getOrCreateLocked(userId);
        String type = request.getType() == null ? "" : request.getType().trim().toUpperCase(Locale.ROOT);
        String content;
        ObjectNode context;
        if (TYPE_PRODUCT.equals(type)) {
            Product product = requireProduct(request.getProductId());
            context = productContext(product, request);
            content = "想咨询「" + product.getName() + "」";
        } else if (TYPE_ORDER.equals(type)) {
            Order order = orderService.getOwnedOrder(requireOrderId(request.getOrderId()), userId);
            context = orderContext(order);
            content = "想咨询订单 " + order.getOrderNo();
        } else {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "不支持的咨询类型");
        }

        User user = userMapper.selectById(userId);
        CustomerServiceMessage message = new CustomerServiceMessage();
        message.setConversationId(conversation.getId());
        message.setSenderId(userId);
        message.setSenderRole(ROLE_CUSTOMER);
        message.setSenderName(displayName(user));
        message.setMessageType(type);
        message.setContent(content);
        message.setContextJson(writeJson(context));
        message.setCreatedAt(LocalDateTime.now());
        messageMapper.insert(message);

        touchConversation(conversation.getId(), preview(type, content), ROLE_CUSTOMER);
        markCustomerRead(conversation.getId());
        return detail(conversation.getId(), userId);
    }

    public int customerUnread(Long userId) {
        CustomerServiceConversation conversation = findConversation(userId);
        return conversation == null ? 0 : valueOrZero(conversation.getCustomerUnread());
    }

    @Transactional
    public ServiceConversationDetailVO clearCustomerHistory(Long userId) {
        CustomerServiceConversation conversation = getOrCreateLocked(userId);
        messageMapper.delete(Wrappers.<CustomerServiceMessage>lambdaQuery()
                .eq(CustomerServiceMessage::getConversationId, conversation.getId()));
        conversationMapper.update(null,
                Wrappers.<CustomerServiceConversation>lambdaUpdate()
                        .eq(CustomerServiceConversation::getId, conversation.getId())
                        .set(CustomerServiceConversation::getLastMessagePreview, null)
                        .set(CustomerServiceConversation::getLastMessageAt, null)
                        .set(CustomerServiceConversation::getLastSenderRole, null)
                        .set(CustomerServiceConversation::getCustomerUnread, 0)
                        .set(CustomerServiceConversation::getStaffUnread, 0)
                        .set(CustomerServiceConversation::getLockedBy, null)
                        .set(CustomerServiceConversation::getLockedByName, null)
                        .set(CustomerServiceConversation::getLockedAt, null)
                        .set(CustomerServiceConversation::getUpdatedAt, LocalDateTime.now()));
        return detail(conversation.getId(), userId);
    }

    @Transactional
    public ServiceConversationDetailVO sendCustomerMessage(Long userId, ServiceMessageRequest request) {
        CustomerServiceConversation conversation = getOrCreateLocked(userId);
        User user = userMapper.selectById(userId);
        MessagePayload payload = normalizeMessage(request.getContent(), request.getImageUrl());
        CustomerServiceMessage message = new CustomerServiceMessage();
        message.setConversationId(conversation.getId());
        message.setSenderId(userId);
        message.setSenderRole(ROLE_CUSTOMER);
        message.setSenderName(displayName(user));
        message.setMessageType(TYPE_TEXT);
        message.setContent(payload.content());
        message.setImageUrl(payload.imageUrl());
        message.setCreatedAt(LocalDateTime.now());
        messageMapper.insert(message);

        touchConversation(conversation.getId(),
                preview(TYPE_TEXT, payload.content(), payload.imageUrl()), ROLE_CUSTOMER);
        markCustomerRead(conversation.getId());
        return detail(conversation.getId(), userId);
    }

    public List<ServiceConversationVO> staffList(Long staffId, String keyword) {
        int limit = Math.max(1, properties.getServiceChat().getStaffListLimit());
        String search = StringUtils.hasText(keyword) ? keyword.trim() : null;
        String pattern = search == null ? null : "%" + search.toLowerCase(Locale.ROOT) + "%";
        List<CustomerServiceConversation> conversations = conversationMapper.selectList(
                Wrappers.<CustomerServiceConversation>lambdaQuery()
                        .isNotNull(CustomerServiceConversation::getLastMessageAt)
                        .and(pattern != null, wrapper -> wrapper
                                .apply("EXISTS (SELECT 1 FROM sys_user u "
                                                + "WHERE u.id = customer_service_conversation.user_id "
                                                + "AND (LOWER(u.nickname) LIKE {0} "
                                                + "OR LOWER(u.username) LIKE {0} "
                                                + "OR LOWER(u.phone) LIKE {0}))",
                                        pattern)
                                .or().apply("LOWER(customer_service_conversation.last_message_preview) LIKE {0}",
                                        pattern)
                                .or().apply("LOWER(customer_service_conversation.locked_by_name) LIKE {0}",
                                        pattern))
                        .orderByDesc(CustomerServiceConversation::getLastMessageAt)
                        .last("LIMIT " + limit));
        if (conversations.isEmpty()) {
            return List.of();
        }
        Set<Long> userIds = conversations.stream()
                .map(CustomerServiceConversation::getUserId)
                .collect(Collectors.toSet());
        Map<Long, User> users = userMapper.selectBatchIds(userIds).stream()
                .collect(Collectors.toMap(User::getId, Function.identity()));
        return conversations.stream()
                .map(conversation -> toConversationVO(conversation,
                        users.get(conversation.getUserId()), staffId))
                .toList();
    }

    @Transactional
    public ServiceConversationDetailVO lock(Long conversationId, AuthUser staff) {
        CustomerServiceConversation conversation = getRequiredForUpdate(conversationId);
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime staleBefore = now.minusSeconds(lockTimeoutSeconds());
        Long staffId = staff.getId();
        boolean available = conversation.getLockedBy() == null
                || staffId.equals(conversation.getLockedBy())
                || (conversation.getLockedAt() != null
                && conversation.getLockedAt().isBefore(staleBefore));
        if (!available) {
            String lockedByName = StringUtils.hasText(conversation.getLockedByName())
                    ? conversation.getLockedByName() : "其他客服";
            throw BusinessException.of(ErrorCode.SERVICE_CONVERSATION_LOCKED,
                    "该客户正在由 " + lockedByName + " 接待");
        }
        int updated = conversationMapper.update(null,
                Wrappers.<CustomerServiceConversation>lambdaUpdate()
                        .eq(CustomerServiceConversation::getId, conversationId)
                        .set(CustomerServiceConversation::getLockedBy, staffId)
                        .set(CustomerServiceConversation::getLockedByName, displayName(staff))
                        .set(CustomerServiceConversation::getLockedAt, now)
                        .set(CustomerServiceConversation::getStaffUnread, 0)
                        .set(CustomerServiceConversation::getUpdatedAt, now));
        if (updated == 0) {
            throw BusinessException.of(ErrorCode.SERVICE_CONVERSATION_LOCKED,
                    "会话状态已变化，请刷新后重试");
        }
        return staffDetail(conversationId, staffId);
    }

    @Transactional
    public ServiceConversationDetailVO heartbeat(Long conversationId, Long staffId) {
        LocalDateTime now = LocalDateTime.now();
        int updated = conversationMapper.update(null,
                Wrappers.<CustomerServiceConversation>lambdaUpdate()
                        .eq(CustomerServiceConversation::getId, conversationId)
                        .eq(CustomerServiceConversation::getLockedBy, staffId)
                        .gt(CustomerServiceConversation::getLockedAt, now.minusSeconds(lockTimeoutSeconds()))
                        .set(CustomerServiceConversation::getLockedAt, now));
        if (updated == 0) {
            throw BusinessException.of(ErrorCode.SERVICE_CONVERSATION_LOCK_LOST);
        }
        return staffDetail(conversationId, staffId);
    }

    @Transactional
    public void unlock(Long conversationId, Long staffId) {
        conversationMapper.update(null,
                Wrappers.<CustomerServiceConversation>lambdaUpdate()
                        .eq(CustomerServiceConversation::getId, conversationId)
                        .eq(CustomerServiceConversation::getLockedBy, staffId)
                        .set(CustomerServiceConversation::getLockedBy, null)
                        .set(CustomerServiceConversation::getLockedByName, null)
                        .set(CustomerServiceConversation::getLockedAt, null));
    }

    @Transactional
    public ServiceConversationDetailVO staffDetail(Long conversationId, Long staffId) {
        CustomerServiceConversation conversation = requireLockedBy(conversationId, staffId);
        markStaffRead(conversation.getId());
        return detail(conversation.getId(), staffId);
    }

    @Transactional
    public ServiceConversationDetailVO staffView(Long conversationId, Long staffId) {
        CustomerServiceConversation conversation = getRequiredForUpdate(conversationId);
        markStaffRead(conversation.getId());
        return detail(conversation.getId(), staffId);
    }

    @Transactional
    public ServiceConversationDetailVO takeover(Long conversationId, AuthUser staff) {
        CustomerServiceConversation conversation = getRequiredForUpdate(conversationId);
        LocalDateTime now = LocalDateTime.now();
        conversationMapper.update(null,
                Wrappers.<CustomerServiceConversation>lambdaUpdate()
                        .eq(CustomerServiceConversation::getId, conversationId)
                        .set(CustomerServiceConversation::getLockedBy, staff.getId())
                        .set(CustomerServiceConversation::getLockedByName, displayName(staff))
                        .set(CustomerServiceConversation::getLockedAt, now)
                        .set(CustomerServiceConversation::getStaffUnread, 0)
                        .set(CustomerServiceConversation::getUpdatedAt, now));
        return staffDetail(conversation.getId(), staff.getId());
    }

    @Transactional
    public ServiceConversationDetailVO sendStaffMessage(Long conversationId, AuthUser staff,
                                                        ServiceMessageRequest request) {
        CustomerServiceConversation conversation = requireLockedBy(conversationId, staff.getId());
        MessagePayload payload = normalizeMessage(request.getContent(), request.getImageUrl());
        CustomerServiceMessage message = new CustomerServiceMessage();
        message.setConversationId(conversation.getId());
        message.setSenderId(staff.getId());
        message.setSenderRole(ROLE_STAFF);
        message.setSenderName(displayName(staff));
        message.setMessageType(TYPE_TEXT);
        message.setContent(payload.content());
        message.setImageUrl(payload.imageUrl());
        message.setCreatedAt(LocalDateTime.now());
        messageMapper.insert(message);

        LocalDateTime now = LocalDateTime.now();
        conversationMapper.update(null,
                Wrappers.<CustomerServiceConversation>lambdaUpdate()
                        .eq(CustomerServiceConversation::getId, conversation.getId())
                        .set(CustomerServiceConversation::getLastMessageAt, now)
                        .set(CustomerServiceConversation::getLastMessagePreview,
                                preview(TYPE_TEXT, payload.content(), payload.imageUrl()))
                        .set(CustomerServiceConversation::getLastSenderRole, ROLE_STAFF)
                        .set(CustomerServiceConversation::getUpdatedAt, now)
                        .set(CustomerServiceConversation::getLockedAt, now)
                        .setSql("customer_unread = customer_unread + 1"));
        return staffDetail(conversation.getId(), staff.getId());
    }

    private ServiceConversationDetailVO detail(Long conversationId, Long viewerId) {
        CustomerServiceConversation conversation = getRequired(conversationId);
        User user = userMapper.selectById(conversation.getUserId());
        List<CustomerServiceMessage> messages = messageMapper.selectList(
                Wrappers.<CustomerServiceMessage>lambdaQuery()
                        .eq(CustomerServiceMessage::getConversationId, conversationId)
                        .orderByAsc(CustomerServiceMessage::getId));
        ServiceConversationDetailVO detail = new ServiceConversationDetailVO();
        detail.setConversation(toConversationVO(conversation, user, viewerId));
        detail.setMessages(messages.stream().map(this::toMessageVO).toList());
        return detail;
    }

    private CustomerServiceConversation getOrCreate(Long userId) {
        CustomerServiceConversation conversation = findConversation(userId);
        if (conversation != null) {
            return conversation;
        }
        CustomerServiceConversation created = new CustomerServiceConversation();
        created.setUserId(userId);
        created.setCustomerUnread(0);
        created.setStaffUnread(0);
        created.setCreatedAt(LocalDateTime.now());
        created.setUpdatedAt(LocalDateTime.now());
        try {
            conversationMapper.insert(created);
            return created;
        } catch (DuplicateKeyException exception) {
            conversation = findConversation(userId);
            if (conversation == null) {
                throw exception;
            }
            return conversation;
        }
    }

    private CustomerServiceConversation findConversation(Long userId) {
        return conversationMapper.selectOne(Wrappers.<CustomerServiceConversation>lambdaQuery()
                .eq(CustomerServiceConversation::getUserId, userId));
    }

    private CustomerServiceConversation getRequired(Long conversationId) {
        CustomerServiceConversation conversation = conversationMapper.selectById(conversationId);
        if (conversation == null) {
            throw BusinessException.of(ErrorCode.SERVICE_CONVERSATION_NOT_FOUND);
        }
        return conversation;
    }

    private CustomerServiceConversation getOrCreateLocked(Long userId) {
        CustomerServiceConversation conversation = getOrCreate(userId);
        CustomerServiceConversation locked = conversationMapper.selectByIdForUpdate(conversation.getId());
        if (locked == null) {
            throw BusinessException.of(ErrorCode.SERVICE_CONVERSATION_NOT_FOUND);
        }
        return locked;
    }

    private CustomerServiceConversation getRequiredForUpdate(Long conversationId) {
        CustomerServiceConversation conversation = conversationMapper.selectByIdForUpdate(conversationId);
        if (conversation == null) {
            throw BusinessException.of(ErrorCode.SERVICE_CONVERSATION_NOT_FOUND);
        }
        return conversation;
    }

    private CustomerServiceConversation requireLockedBy(Long conversationId, Long staffId) {
        CustomerServiceConversation conversation = getRequiredForUpdate(conversationId);
        LocalDateTime staleBefore = LocalDateTime.now().minusSeconds(lockTimeoutSeconds());
        boolean locked = staffId.equals(conversation.getLockedBy())
                && conversation.getLockedAt() != null
                && conversation.getLockedAt().isAfter(staleBefore);
        if (!locked) {
            throw BusinessException.of(ErrorCode.SERVICE_CONVERSATION_LOCK_LOST);
        }
        return conversation;
    }

    private void markCustomerRead(Long conversationId) {
        conversationMapper.update(null,
                Wrappers.<CustomerServiceConversation>lambdaUpdate()
                        .eq(CustomerServiceConversation::getId, conversationId)
                        .set(CustomerServiceConversation::getCustomerUnread, 0));
    }

    private void markStaffRead(Long conversationId) {
        conversationMapper.update(null,
                Wrappers.<CustomerServiceConversation>lambdaUpdate()
                        .eq(CustomerServiceConversation::getId, conversationId)
                        .set(CustomerServiceConversation::getStaffUnread, 0));
    }

    private void touchConversation(Long conversationId, String preview, String senderRole) {
        LocalDateTime now = LocalDateTime.now();
        LambdaUpdateWrapper<CustomerServiceConversation> update = Wrappers.<CustomerServiceConversation>lambdaUpdate()
                .eq(CustomerServiceConversation::getId, conversationId)
                .set(CustomerServiceConversation::getLastMessageAt, now)
                .set(CustomerServiceConversation::getLastMessagePreview, preview)
                .set(CustomerServiceConversation::getLastSenderRole, senderRole)
                .set(CustomerServiceConversation::getUpdatedAt, now);
        update.setSql("staff_unread = staff_unread + 1");
        conversationMapper.update(null, update);
    }

    private ServiceConversationVO toConversationVO(CustomerServiceConversation conversation,
                                                   User user,
                                                   Long viewerId) {
        ServiceConversationVO vo = new ServiceConversationVO();
        vo.setId(conversation.getId());
        vo.setUserId(conversation.getUserId());
        vo.setUserNickname(displayName(user));
        vo.setUserUsername(user == null ? null : user.getUsername());
        vo.setUserPhone(user == null ? null : user.getPhone());
        vo.setUserAvatarUrl(user == null ? null : user.getAvatarUrl());
        vo.setLastMessagePreview(conversation.getLastMessagePreview());
        vo.setLastMessageAt(conversation.getLastMessageAt());
        vo.setLastSenderRole(conversation.getLastSenderRole());
        vo.setCustomerUnread(valueOrZero(conversation.getCustomerUnread()));
        vo.setStaffUnread(valueOrZero(conversation.getStaffUnread()));
        boolean locked = conversation.getLockedBy() != null
                && conversation.getLockedAt() != null
                && conversation.getLockedAt().isAfter(LocalDateTime.now().minusSeconds(lockTimeoutSeconds()));
        vo.setLocked(locked);
        vo.setLockedByMe(locked && viewerId != null && viewerId.equals(conversation.getLockedBy()));
        vo.setLockedByName(locked ? conversation.getLockedByName() : null);
        vo.setLockedAt(locked ? conversation.getLockedAt() : null);
        vo.setCreatedAt(conversation.getCreatedAt());
        return vo;
    }

    private ServiceMessageVO toMessageVO(CustomerServiceMessage message) {
        ServiceMessageVO vo = new ServiceMessageVO();
        vo.setId(message.getId());
        vo.setConversationId(message.getConversationId());
        vo.setSenderRole(message.getSenderRole());
        vo.setSenderName(message.getSenderName());
        vo.setMessageType(message.getMessageType());
        vo.setContent(message.getContent());
        vo.setImageUrl(message.getImageUrl());
        vo.setCreatedAt(message.getCreatedAt());
        if (StringUtils.hasText(message.getContextJson())) {
            try {
                vo.setContext(objectMapper.readTree(message.getContextJson()));
            } catch (Exception exception) {
                log.warn("Failed to parse customer service context for message {}", message.getId(), exception);
            }
        }
        return vo;
    }

    private ObjectNode productContext(Product product, ServiceContextRequest request) {
        ObjectNode context = objectMapper.createObjectNode();
        context.put("type", TYPE_PRODUCT);
        context.put("productId", product.getId());
        context.put("name", product.getName());
        context.put("category", product.getCategory());
        context.put("imageUrl", product.getImageUrl());
        context.put("price", product.getPrice());
        context.put("originalPrice", product.getOriginalPrice());
        if (StringUtils.hasText(request.getSpecName())) {
            context.put("specName", request.getSpecName().trim());
        }
        if (StringUtils.hasText(request.getWrapName())) {
            context.put("wrapName", request.getWrapName().trim());
        }
        int quantity = request.getQuantity() == null ? 1 : Math.max(1, Math.min(99, request.getQuantity()));
        context.put("quantity", quantity);
        return context;
    }

    private ObjectNode orderContext(Order order) {
        ObjectNode context = objectMapper.createObjectNode();
        context.put("type", TYPE_ORDER);
        context.put("orderId", order.getId());
        context.put("orderNo", order.getOrderNo());
        context.put("status", order.getStatus());
        context.put("statusLabel", orderStatusLabel(order.getStatus()));
        context.put("payAmount", order.getPayAmount());
        context.put("receiverName", order.getReceiverName());
        context.put("receiverPhone", order.getReceiverPhone());
        context.put("receiverAddress", order.getReceiverAddress());
        if (order.getDeliveryAt() != null) {
            context.put("deliveryAt", order.getDeliveryAt().toString());
        }
        if (StringUtils.hasText(order.getDeliveryType())) {
            context.put("deliveryType", order.getDeliveryType());
        }
        ArrayNode items = context.putArray("items");
        for (OrderItem item : orderService.items(order.getId())) {
            ObjectNode itemNode = items.addObject();
            itemNode.put("productId", item.getProductId());
            itemNode.put("productName", item.getProductName());
            itemNode.put("productImage", item.getProductImage());
            itemNode.put("specName", item.getSpecName());
            itemNode.put("wrapName", item.getWrapName());
            itemNode.put("quantity", item.getQuantity());
            itemNode.put("subtotal", item.getSubtotal());
        }
        return context;
    }

    private Product requireProduct(Long productId) {
        if (productId == null) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "商品ID不能为空");
        }
        Product product = productMapper.selectById(productId);
        if (product == null) {
            throw BusinessException.of(ErrorCode.PRODUCT_NOT_FOUND);
        }
        return product;
    }

    private Long requireOrderId(Long orderId) {
        if (orderId == null) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "订单ID不能为空");
        }
        return orderId;
    }

    private MessagePayload normalizeMessage(String content, String imageUrl) {
        String normalizedContent = content == null ? "" : content.trim();
        String normalizedImage = StringUtils.hasText(imageUrl) ? imageUrl.trim() : null;
        if (normalizedContent.isEmpty() && normalizedImage == null) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "消息内容或图片不能为空");
        }
        if (normalizedContent.length() > 1000) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "消息内容不能超过1000字");
        }
        if (normalizedImage != null && normalizedImage.length() > 500) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "图片地址不能超过500字");
        }
        return new MessagePayload(normalizedContent, normalizedImage);
    }

    private String preview(String type, String content) {
        return preview(type, content, null);
    }

    private String preview(String type, String content, String imageUrl) {
        String prefix = switch (type) {
            case TYPE_PRODUCT -> "[商品] ";
            case TYPE_ORDER -> "[订单] ";
            default -> "";
        };
        String flattened = content == null ? "" : content.replaceAll("\\s+", " ").trim();
        String value;
        if (StringUtils.hasText(flattened)) {
            value = prefix + flattened + (StringUtils.hasText(imageUrl) ? " [图片]" : "");
        } else {
            value = prefix + "[图片]";
        }
        return value.length() <= 140 ? value : value.substring(0, 137) + "...";
    }

    private String orderStatusLabel(String status) {
        if (!StringUtils.hasText(status)) {
            return "";
        }
        try {
            return OrderStatus.valueOf(status).getLabel();
        } catch (IllegalArgumentException exception) {
            return status;
        }
    }

    private String displayName(User user) {
        if (user == null) {
            return "客户";
        }
        if (StringUtils.hasText(user.getNickname())) {
            return user.getNickname();
        }
        return StringUtils.hasText(user.getUsername()) ? user.getUsername() : "客户";
    }

    private String displayName(AuthUser user) {
        if (StringUtils.hasText(user.getNickname())) {
            return user.getNickname();
        }
        return StringUtils.hasText(user.getUsername()) ? user.getUsername() : "客服";
    }

    private int valueOrZero(Integer value) {
        return value == null ? 0 : value;
    }

    private int lockTimeoutSeconds() {
        return Math.max(30, properties.getServiceChat().getLockTimeoutSeconds());
    }

    private String writeJson(ObjectNode context) {
        try {
            return objectMapper.writeValueAsString(context);
        } catch (Exception exception) {
            throw BusinessException.of(ErrorCode.INTERNAL_ERROR, "咨询信息生成失败");
        }
    }

    private record MessagePayload(String content, String imageUrl) {
    }
}
