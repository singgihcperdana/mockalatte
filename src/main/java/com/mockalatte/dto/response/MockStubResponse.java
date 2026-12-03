package com.mockalatte.dto.response;

import com.mockalatte.entity.MockStub;

import java.time.Instant;
import java.util.UUID;

public record MockStubResponse(
        UUID id,
        UUID projectId,
        String name,
        Integer priority,
        String method,
        String urlMatchType,
        String urlPattern,
        Integer statusCode,
        Integer delayMs,
        boolean enabled,
        String mappingJson,
        Instant createdAt,
        Instant updatedAt,
        String createdBy,
        String updatedBy
) {
    public static MockStubResponse from(MockStub stub) {
        return new MockStubResponse(
                stub.getId(),
                stub.getProjectId(),
                stub.getName(),
                stub.getPriority(),
                stub.getMethod(),
                stub.getUrlMatchType(),
                stub.getUrlPattern(),
                stub.getStatusCode(),
                stub.getDelayMs(),
                stub.isEnabled(),
                stub.getMappingJson(),
                stub.getCreatedAt(),
                stub.getUpdatedAt(),
                stub.getCreatedBy(),
                stub.getUpdatedBy()
        );
    }
}
