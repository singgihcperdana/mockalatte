package com.mockalatte.controller;

import com.mockalatte.dto.response.ApiResponse;
import com.mockalatte.dto.response.GlobalRequestLogEntry;
import com.mockalatte.dto.response.ProjectResponse;
import com.mockalatte.service.ProjectService;
import com.mockalatte.service.RequestLogService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/logs")
public class GlobalRequestLogController {

    private final ProjectService projectService;
    private final RequestLogService requestLogService;

    public GlobalRequestLogController(ProjectService projectService, RequestLogService requestLogService) {
        this.projectService = projectService;
        this.requestLogService = requestLogService;
    }

    @GetMapping
    public ApiResponse<List<GlobalRequestLogEntry>> getGlobalLogs(
            @RequestParam(required = false) UUID projectId,
            @RequestParam(defaultValue = "all") String filter,
            @RequestParam(required = false) UUID stubId,
            Authentication authentication
    ) {
        boolean admin = isAdmin(authentication);
        String username = authentication.getName();
        List<ProjectResponse> targetProjects;
        if (projectId != null) {
            targetProjects = List.of(projectService.getProject(projectId, username, admin));
        } else {
            targetProjects = projectService.listProjects(username, admin);
        }
        return ApiResponse.ok(requestLogService.getGlobalLogs(targetProjects, filter, stubId));
    }

    @DeleteMapping
    public ApiResponse<Void> clearGlobalLogs(
            @RequestParam(required = false) UUID projectId,
            Authentication authentication
    ) {
        boolean admin = isAdmin(authentication);
        String username = authentication.getName();
        if (projectId != null) {
            projectService.requireAccessibleProject(projectId, username, admin);
            requestLogService.clearLogs(projectId);
        } else {
            List<ProjectResponse> accessible = projectService.listProjects(username, admin);
            for (ProjectResponse project : accessible) {
                requestLogService.clearLogs(project.id());
            }
        }
        return ApiResponse.ok(null);
    }

    private boolean isAdmin(Authentication authentication) {
        return authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
    }
}
