package com.mockalatte.dto.response;

import com.mockalatte.entity.User;
import com.mockalatte.entity.UserRole;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record UserResponse(
        UUID id,
        String username,
        UserRole role,
        boolean enabled,
        List<UUID> projectIds,
        Instant createdAt,
        Instant updatedAt
) {
    public static UserResponse from(User user, List<UUID> projectIds) {
        return new UserResponse(
                user.getId(),
                user.getUsername(),
                user.getRole(),
                user.isEnabled(),
                projectIds,
                user.getCreatedAt(),
                user.getUpdatedAt()
        );
    }
}
