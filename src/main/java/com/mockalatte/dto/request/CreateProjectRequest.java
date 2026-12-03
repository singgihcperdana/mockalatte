package com.mockalatte.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateProjectRequest(
        @NotBlank(message = "Project name is required")
        @Size(max = 100, message = "Project name must be at most 100 characters")
        String name,

        @NotNull(message = "Port is required")
        @Min(value = 1024, message = "Port must be between 1024 and 65535")
        @Max(value = 65535, message = "Port must be between 1024 and 65535")
        Integer port,

        @Size(max = 500, message = "Description must be at most 500 characters")
        String description,

        boolean enabled
) {
}
