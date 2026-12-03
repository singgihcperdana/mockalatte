package com.mockalatte.dto.response;

import com.mockalatte.entity.Project;

import java.time.Instant;
import java.util.UUID;

public record ProjectResponse(
        UUID id,
        String name,
        Integer port,
        String description,
        boolean enabled,
        boolean running,
        long activeMockCount,
        long totalMockCount,
        Instant createdAt,
        Instant updatedAt
) {
    public static ProjectResponse from(
            Project project,
            boolean running,
            long activeMockCount,
            long totalMockCount
    ) {
        return new ProjectResponse(
                project.getId(),
                project.getName(),
                project.getPort(),
                project.getDescription(),
                project.isEnabled(),
                running,
                activeMockCount,
                totalMockCount,
                project.getCreatedAt(),
                project.getUpdatedAt()
        );
    }
}
