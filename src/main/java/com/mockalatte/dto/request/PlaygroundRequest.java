package com.mockalatte.dto.request;

import jakarta.validation.constraints.NotBlank;

import java.util.Map;

public record PlaygroundRequest(
        @NotBlank(message = "HTTP method is required")
        String method,

        String pathAndQuery,

        Map<String, String> headers,

        String body
) {
}
