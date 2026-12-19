package com.flower.mall.module.feedback.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.flower.mall.common.api.PageResult;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.common.util.SecurityUtils;
import com.flower.mall.module.feedback.dto.FeedbackCreateRequest;
import com.flower.mall.module.feedback.dto.FeedbackStatusRequest;
import com.flower.mall.module.feedback.dto.FeedbackVO;
import com.flower.mall.module.feedback.entity.UserFeedback;
import com.flower.mall.module.feedback.mapper.UserFeedbackMapper;
import com.flower.mall.security.AuthUser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class FeedbackService {

    public static final String PENDING = "PENDING";
    public static final String HANDLED = "HANDLED";

    private final UserFeedbackMapper feedbackMapper;

    @Transactional
    public FeedbackVO submit(FeedbackCreateRequest request) {
        AuthUser user = SecurityUtils.currentUser();
        UserFeedback feedback = new UserFeedback();
        feedback.setUserId(user.getId());
        feedback.setUsername(user.getUsername());
        feedback.setNickname(user.getNickname());
        feedback.setRole(user.getRole().name());
        feedback.setContent(request.getContent().trim());
        feedback.setContact(StringUtils.hasText(request.getContact())
                ? request.getContact().trim() : null);
        feedback.setStatus(PENDING);
        feedbackMapper.insert(feedback);
        return FeedbackVO.from(feedbackMapper.selectById(feedback.getId()));
    }

    public PageResult<FeedbackVO> page(long page, long size, String keyword, String status) {
        long current = com.flower.mall.common.api.PageUtils.normalizePage(page);
        long pageSize = com.flower.mall.common.api.PageUtils.normalizeSize(size);
        String normalizedStatus = normalizeStatus(status, false);
        LambdaQueryWrapper<UserFeedback> wrapper = new LambdaQueryWrapper<>();
        if (normalizedStatus != null) {
            wrapper.eq(UserFeedback::getStatus, normalizedStatus);
        }
        if (StringUtils.hasText(keyword)) {
            String value = keyword.trim();
            wrapper.and(query -> query
                    .like(UserFeedback::getUsername, value)
                    .or()
                    .like(UserFeedback::getNickname, value)
                    .or()
                    .like(UserFeedback::getContent, value)
                    .or()
                    .like(UserFeedback::getContact, value));
        }
        wrapper.orderByDesc(UserFeedback::getCreatedAt)
                .orderByDesc(UserFeedback::getId);
        Page<UserFeedback> result = feedbackMapper.selectPage(
                com.flower.mall.common.api.PageUtils.of(current, pageSize), wrapper);
        return PageResult.of(result, FeedbackVO::from);
    }

    @Transactional
    public FeedbackVO updateStatus(Long id, FeedbackStatusRequest request) {
        getRequired(id);
        String status = normalizeStatus(request.getStatus(), true);
        Long handledBy = null;
        String handledByName = null;
        LocalDateTime handledAt = null;
        if (HANDLED.equals(status)) {
            AuthUser operator = SecurityUtils.currentUser();
            handledBy = operator.getId();
            handledByName = operator.getNickname() != null && !operator.getNickname().isBlank()
                    ? operator.getNickname() : operator.getUsername();
            handledAt = LocalDateTime.now();
        }
        feedbackMapper.update(null, Wrappers.<UserFeedback>lambdaUpdate()
                .eq(UserFeedback::getId, id)
                .set(UserFeedback::getStatus, status)
                .set(UserFeedback::getHandledBy, handledBy)
                .set(UserFeedback::getHandledByName, handledByName)
                .set(UserFeedback::getHandledAt, handledAt)
                .set(UserFeedback::getUpdatedAt, LocalDateTime.now()));
        return FeedbackVO.from(feedbackMapper.selectById(id));
    }

    @Transactional
    public void delete(Long id) {
        getRequired(id);
        feedbackMapper.deleteById(id);
    }

    private UserFeedback getRequired(Long id) {
        UserFeedback feedback = feedbackMapper.selectById(id);
        if (feedback == null) {
            throw BusinessException.of(ErrorCode.FEEDBACK_NOT_FOUND);
        }
        return feedback;
    }

    private String normalizeStatus(String status, boolean required) {
        if (!StringUtils.hasText(status)) {
            if (required) {
                throw BusinessException.of(ErrorCode.FEEDBACK_STATUS_INVALID);
            }
            return null;
        }
        String value = status.trim().toUpperCase();
        if (!PENDING.equals(value) && !HANDLED.equals(value)) {
            throw BusinessException.of(ErrorCode.FEEDBACK_STATUS_INVALID);
        }
        return value;
    }
}
