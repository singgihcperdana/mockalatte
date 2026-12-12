package com.mockalatte.controller;

import com.mockalatte.dto.request.CreateProjectRequest;
import com.mockalatte.dto.request.PlaygroundRequest;
import com.mockalatte.dto.request.UpdateProjectRequest;
import com.mockalatte.dto.response.ApiResponse;
import com.mockalatte.dto.response.PlaygroundResponse;
import com.mockalatte.dto.response.PortCheckResponse;
import com.mockalatte.dto.response.PortRangeResponse;
import com.mockalatte.dto.response.ProjectResponse;
import com.mockalatte.service.PlaygroundService;
import com.mockalatte.service.ProjectService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/projects")
@RequiredArgsConstructor
public class ProjectController {

    private final ProjectService projectService;
    private final PlaygroundService playgroundService;

    @GetMapping
    public ApiResponse<List<ProjectResponse>> listProjects(Authentication authentication) {
        return ApiResponse.ok(projectService.listProjects(authentication.getName(), isAdmin(authentication)));
    }

    @GetMapping("/{id}")
    public ApiResponse<ProjectResponse> getProject(@PathVariable UUID id, Authentication authentication) {
        return ApiResponse.ok(projectService.getProject(id, authentication.getName(), isAdmin(authentication)));
    }

    @GetMapping("/port-range")
    public ApiResponse<PortRangeResponse> getPortRange() {
        return ApiResponse.ok(projectService.getPortRange());
    }

    @GetMapping("/check-port")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<PortCheckResponse> checkPort(
            @RequestParam Integer port,
            @RequestParam(required = false) UUID excludeProjectId
    ) {
        return ApiResponse.ok(projectService.checkPort(port, excludeProjectId));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<ProjectResponse>> createProject(@Valid @RequestBody CreateProjectRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created(projectService.createProject(request)));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<ProjectResponse> updateProject(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateProjectRequest request
    ) {
        return ApiResponse.ok(projectService.updateProject(id, request));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> deleteProject(@PathVariable UUID id) {
        projectService.deleteProject(id);
        return ApiResponse.ok(null);
    }

    @PostMapping("/{id}/playground")
    public ApiResponse<PlaygroundResponse> executePlayground(
            @PathVariable UUID id,
            @Valid @RequestBody PlaygroundRequest request,
            Authentication authentication
    ) {
        return ApiResponse.ok(playgroundService.execute(
                id, request, authentication.getName(), isAdmin(authentication)));
    }

    private boolean isAdmin(Authentication authentication) {
        return authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
    }
}
