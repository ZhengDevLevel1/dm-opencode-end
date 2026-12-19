package com.flower.mall.module.user.service;

import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.flower.mall.common.api.PageResult;
import com.flower.mall.common.api.PageUtils;
import com.flower.mall.common.enums.EmailCodeScene;
import com.flower.mall.common.enums.UserRole;
import com.flower.mall.common.enums.UserStatus;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.common.util.SecurityUtils;
import com.flower.mall.module.auth.service.EmailCodeService;
import com.flower.mall.module.preference.service.ThemePreferenceService;
import com.flower.mall.module.store.entity.Store;
import com.flower.mall.module.store.service.StoreService;
import com.flower.mall.module.user.dto.AdminUserCreateRequest;
import com.flower.mall.module.user.dto.AdminUserUpdateRequest;
import com.flower.mall.module.user.dto.ChangePasswordRequest;
import com.flower.mall.module.user.dto.UpdateProfileRequest;
import com.flower.mall.module.user.dto.UserVO;
import com.flower.mall.module.user.entity.User;
import com.flower.mall.module.user.mapper.UserMapper;
import com.flower.mall.security.UserDetailsServiceImpl;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserMapper userMapper;
    private final PasswordEncoder passwordEncoder;
    private final EmailCodeService emailCodeService;
    private final UserDetailsServiceImpl userDetailsService;
    private final StoreService storeService;
    private final ThemePreferenceService themePreferenceService;

    public PageResult<UserVO> page(long page, long size, String keyword, String role, String status) {
        IPage<User> userPage = userMapper.selectPage(PageUtils.of(page, size), Wrappers.<User>lambdaQuery()
                .and(StringUtils.hasText(keyword), wrapper -> wrapper
                        .like(User::getUsername, keyword)
                        .or().like(User::getNickname, keyword)
                        .or().like(User::getPhone, keyword))
                .eq(StringUtils.hasText(role), User::getRole, role)
                .eq(StringUtils.hasText(status), User::getStatus, status)
                .orderByDesc(User::getId));
        Map<Long, String> storeNames = storeService.namesByIds(
                userPage.getRecords().stream().map(User::getStoreId).toList());
        List<UserVO> records = userPage.getRecords().stream()
                .map(user -> UserVO.from(user, storeNames.get(user.getStoreId())))
                .toList();
        return PageResult.of(records, userPage.getTotal(), userPage.getCurrent(), userPage.getSize());
    }

    public User getRequired(Long userId) {
        User user = userMapper.selectById(userId);
        if (user == null) {
            throw BusinessException.of(ErrorCode.USER_NOT_FOUND);
        }
        return user;
    }

    public UserVO currentProfile() {
        return toVO(getRequired(SecurityUtils.currentUserId()));
    }

    @Transactional
    public UserVO create(AdminUserCreateRequest request) {
        Long count = userMapper.selectCount(Wrappers.<User>lambdaQuery()
                .eq(User::getUsername, request.getUsername()));
        if (count > 0) {
            throw BusinessException.of(ErrorCode.USERNAME_EXISTS);
        }
        User user = new User();
        user.setUsername(request.getUsername());
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setNickname(StringUtils.hasText(request.getNickname()) ? request.getNickname() : request.getUsername());
        user.setPhone(blankToNull(request.getPhone()));
        String email = normalizeEmail(request.getEmail());
        if (email != null && userMapper.selectCount(Wrappers.<User>lambdaQuery()
                .eq(User::getEmail, email)) > 0) {
            throw BusinessException.of(ErrorCode.EMAIL_ALREADY_REGISTERED);
        }
        user.setEmail(email);
        String role = UserRole.valueOf(request.getRole()).name();
        user.setRole(role);
        user.setStatus(UserStatus.ENABLED.name());
        if (UserRole.STAFF.name().equals(role) && request.getStoreId() != null
                && request.getStoreId() > 0) {
            storeService.getRequired(request.getStoreId());
            user.setStoreId(request.getStoreId());
        }
        try {
            userMapper.insert(user);
        } catch (DuplicateKeyException exception) {
            if (isEmailDuplicate(exception)) {
                throw BusinessException.of(ErrorCode.EMAIL_ALREADY_REGISTERED);
            }
            throw BusinessException.of(ErrorCode.USERNAME_EXISTS);
        }
        themePreferenceService.createDefaultForUser(user.getId());
        return toVO(userMapper.selectById(user.getId()));
    }

    @Transactional
    public UserVO update(Long userId, AdminUserUpdateRequest request) {
        User user = getRequired(userId);
        if (request.getNickname() != null) {
            user.setNickname(request.getNickname());
        }
        if (request.getPhone() != null) {
            user.setPhone(blankToNull(request.getPhone()));
        }
        if (request.getEmail() != null) {
            String email = normalizeEmail(request.getEmail());
            if (email != null && userMapper.selectCount(Wrappers.<User>lambdaQuery()
                    .eq(User::getEmail, email)
                    .ne(User::getId, userId)) > 0) {
                throw BusinessException.of(ErrorCode.EMAIL_ALREADY_REGISTERED);
            }
            user.setEmail(email);
        }
        String nextRole = user.getRole();
        if (StringUtils.hasText(request.getRole())) {
            nextRole = UserRole.valueOf(request.getRole()).name();
            user.setRole(nextRole);
        }
        if (StringUtils.hasText(request.getStatus())) {
            if (UserStatus.DISABLED.name().equals(request.getStatus())
                    && userId.equals(SecurityUtils.currentUserId())) {
                throw BusinessException.of(ErrorCode.BAD_REQUEST, "不能禁用当前登录账号");
            }
            user.setStatus(UserStatus.valueOf(request.getStatus()).name());
        }
        if (!UserRole.STAFF.name().equals(nextRole)) {
            user.setStoreId(null);
        } else if (request.getStoreId() != null) {
            if (request.getStoreId() > 0) {
                storeService.getRequired(request.getStoreId());
                user.setStoreId(request.getStoreId());
            } else {
                user.setStoreId(null);
            }
        }
        try {
            userMapper.updateById(user);
        } catch (DuplicateKeyException exception) {
            if (isEmailDuplicate(exception)) {
                throw BusinessException.of(ErrorCode.EMAIL_ALREADY_REGISTERED);
            }
            throw exception;
        }
        userDetailsService.evict(userId);
        return toVO(userMapper.selectById(userId));
    }

    @Transactional
    public void resetPassword(Long userId, String newPassword) {
        getRequired(userId);
        User update = new User();
        update.setId(userId);
        update.setPassword(passwordEncoder.encode(newPassword));
        userMapper.updateById(update);
        userDetailsService.evict(userId);
    }

    @Transactional
    public UserVO updateProfile(UpdateProfileRequest request) {
        Long userId = SecurityUtils.currentUserId();
        User user = getRequired(userId);
        if (request.getNickname() != null) {
            user.setNickname(request.getNickname());
        }
        if (request.getPhone() != null) {
            user.setPhone(blankToNull(request.getPhone()));
        }
        if (request.getEmail() != null) {
            String nextEmail = normalizeEmail(request.getEmail());
            String currentEmail = normalizeEmail(user.getEmail());
            if (nextEmail == null) {
                user.setEmail(null);
            } else if (!nextEmail.equals(currentEmail)) {
                Long exists = userMapper.selectCount(Wrappers.<User>lambdaQuery()
                        .eq(User::getEmail, nextEmail)
                        .ne(User::getId, userId));
                if (exists > 0) {
                    throw BusinessException.of(ErrorCode.EMAIL_ALREADY_REGISTERED);
                }
                if (!StringUtils.hasText(request.getEmailCode())) {
                    throw BusinessException.of(ErrorCode.BAD_REQUEST, "修改邮箱需要验证码");
                }
                emailCodeService.verifyAndConsume(nextEmail, EmailCodeScene.CHANGE_EMAIL, request.getEmailCode());
                user.setEmail(nextEmail);
            }
        }
        if (request.getAvatarUrl() != null) {
            user.setAvatarUrl(StringUtils.hasText(request.getAvatarUrl())
                    ? request.getAvatarUrl().trim()
                    : "");
        }
        try {
            userMapper.updateById(user);
        } catch (DuplicateKeyException exception) {
            if (isEmailDuplicate(exception)) {
                throw BusinessException.of(ErrorCode.EMAIL_ALREADY_REGISTERED);
            }
            throw exception;
        }
        userDetailsService.evict(userId);
        return toVO(userMapper.selectById(userId));
    }

    @Transactional
    public void changePassword(ChangePasswordRequest request) {
        User user = getRequired(SecurityUtils.currentUserId());
        if (StringUtils.hasText(request.getOldPassword())) {
            if (!passwordEncoder.matches(request.getOldPassword(), user.getPassword())) {
                throw BusinessException.of(ErrorCode.PASSWORD_INCORRECT);
            }
        } else if (StringUtils.hasText(request.getEmailCode())) {
            if (!StringUtils.hasText(user.getEmail())) {
                throw BusinessException.of(ErrorCode.BAD_REQUEST, "当前账号未绑定邮箱，无法使用验证码修改密码");
            }
            emailCodeService.verifyAndConsume(
                    user.getEmail(), EmailCodeScene.CHANGE_PASSWORD, request.getEmailCode());
        } else {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "请提供原密码或邮箱验证码");
        }
        User update = new User();
        update.setId(user.getId());
        update.setPassword(passwordEncoder.encode(request.getNewPassword()));
        userMapper.updateById(update);
        userDetailsService.evict(user.getId());
    }

    private UserVO toVO(User user) {
        Store store = storeService.find(user.getStoreId());
        return UserVO.from(user, store == null ? null : store.getName());
    }

    private String blankToNull(String value) {
        return StringUtils.hasText(value) ? value : null;
    }

    private String normalizeEmail(String value) {
        return StringUtils.hasText(value) ? value.trim().toLowerCase(Locale.ROOT) : null;
    }

    private boolean isEmailDuplicate(DuplicateKeyException exception) {
        String message = exception.getMostSpecificCause().getMessage();
        return message != null && message.toLowerCase(Locale.ROOT).contains("email");
    }
}
