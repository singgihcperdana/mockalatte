package com.mockalatte.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record SaveMockStubRequest(
        @NotBlank(message = "Mock name is required")
        @Size(max = 150, message = "Mock name must be at most 150 characters")
        String name,

        @Min(value = 1, message = "Priority must be at least 1")
        Integer priority,

        @NotBlank(message = "HTTP method is required")
        @Size(max = 10, message = "HTTP method must be at most 10 characters")
        String method,

        @NotBlank(message = "URL match type is required")
        @Size(max = 20, message = "URL match type must be at most 20 characters")
        String urlMatchType,

        @NotBlank(message = "Endpoint URL is required")
        @Size(max = 500, message = "Endpoint URL must be at most 500 characters")
        String urlPattern,

        @NotNull(message = "HTTP status code is required")
        @Min(value = 100, message = "HTTP status code must be between 100 and 599")
        @Max(value = 599, message = "HTTP status code must be between 100 and 599")
        Integer statusCode,

        @Min(value = 0, message = "Delay must be at least 0 ms")
        Integer delayMs,

        boolean enabled,

        @NotBlank(message = "Mapping JSON is required")
        String mappingJson
) {
}
