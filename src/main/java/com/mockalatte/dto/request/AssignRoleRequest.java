package com.mockalatte.dto.request;

import com.mockalatte.entity.UserRole;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record AssignRoleRequest(
        @NotNull(message = "User ID is required")
        UUID userId,

        @NotNull(message = "Role is required")
        UserRole role
) {
}
