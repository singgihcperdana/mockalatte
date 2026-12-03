package com.mockalatte.dto.response;

public record PortCheckResponse(
        boolean available,
        String message
) {
}
