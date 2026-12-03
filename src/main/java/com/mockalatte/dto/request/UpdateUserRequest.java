package com.mockalatte.dto.request;

import com.mockalatte.entity.UserRole;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

public record UpdateUserRequest(
        @NotBlank(message = "Username is required")
        @Size(max = 100, message = "Username must be at most 100 characters")
        String username,

        @Size(max = 100, message = "Password must be at most 100 characters")
        String password,

        @NotNull(message = "Role is required")
        UserRole role,

        boolean enabled,

        List<UUID> projectIds
) {
}
