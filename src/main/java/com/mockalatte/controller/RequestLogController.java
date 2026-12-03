package com.mockalatte.controller;

import com.mockalatte.dto.response.ApiResponse;
import com.mockalatte.dto.response.RequestLogEntry;
import com.mockalatte.service.ProjectService;
import com.mockalatte.service.RequestLogService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/projects/{projectId}/logs")
public class RequestLogController {

    private final ProjectService projectService;
    private final RequestLogService requestLogService;

    public RequestLogController(ProjectService projectService, RequestLogService requestLogService) {
        this.projectService = projectService;
        this.requestLogService = requestLogService;
    }

    @GetMapping
    public ApiResponse<List<RequestLogEntry>> getLogs(
            @PathVariable UUID projectId,
            @RequestParam(defaultValue = "all") String filter,
            @RequestParam(required = false) UUID stubId,
            Authentication authentication
    ) {
        projectService.requireAccessibleProject(projectId, authentication.getName(), isAdmin(authentication));
        return ApiResponse.ok(requestLogService.getLogs(projectId, filter, stubId));
    }

    @GetMapping("/{logId}")
    public ApiResponse<RequestLogEntry> getFullLog(
            @PathVariable UUID projectId,
            @PathVariable UUID logId,
            Authentication authentication
    ) {
        projectService.requireAccessibleProject(projectId, authentication.getName(), isAdmin(authentication));
        RequestLogEntry entry = requestLogService.getFullLog(projectId, logId)
                .orElseThrow(() -> new IllegalArgumentException("Request log not found: " + logId));
        return ApiResponse.ok(entry);
    }

    @DeleteMapping
    public ApiResponse<Void> clearLogs(
            @PathVariable UUID projectId,
            Authentication authentication
    ) {
        projectService.requireAccessibleProject(projectId, authentication.getName(), isAdmin(authentication));
        requestLogService.clearLogs(projectId);
        return ApiResponse.ok(null);
    }

    private boolean isAdmin(Authentication authentication) {
        return authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
    }
}
