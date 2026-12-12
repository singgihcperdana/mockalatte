package com.mockalatte.service;

import com.mockalatte.config.MockalatteProperties;
import com.mockalatte.dto.request.CreateProjectRequest;
import com.mockalatte.dto.request.UpdateProjectRequest;
import com.mockalatte.dto.response.PortCheckResponse;
import com.mockalatte.dto.response.PortRangeResponse;
import com.mockalatte.dto.response.ProjectResponse;
import com.mockalatte.entity.Project;
import com.mockalatte.entity.User;
import com.mockalatte.repository.MockStubRepository;
import com.mockalatte.repository.ProjectRepository;
import com.mockalatte.repository.UserProjectAccessRepository;
import com.mockalatte.repository.UserRepository;
import com.mockalatte.wiremock.WireMockManager;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ProjectService {

    private final ProjectRepository projectRepository;
    private final UserRepository userRepository;
    private final UserProjectAccessRepository accessRepository;
    private final MockStubRepository mockStubRepository;
    private final MockalatteProperties properties;
    private final WireMockManager wireMockManager;
    private final RequestLogService requestLogService;

    @Transactional(readOnly = true)
    public List<ProjectResponse> listProjects(String currentUsername, boolean isAdmin) {
        List<Project> projects;
        if (isAdmin) {
            projects = projectRepository.findAllByOrderByNameAsc();
        } else {
            User user = findUserByUsernameOrThrow(currentUsername);
            List<UUID> assignedIds = accessRepository.findByIdUserId(user.getId()).stream()
                    .map(access -> access.getId().getProjectId())
                    .toList();
            projects = assignedIds.isEmpty()
                    ? Collections.emptyList()
                    : projectRepository.findByIdInOrderByNameAsc(assignedIds);
        }
        return projects.stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public ProjectResponse getProject(UUID projectId, String currentUsername, boolean isAdmin) {
        Project project = requireAccessibleProject(projectId, currentUsername, isAdmin);
        return toResponse(project);
    }

    @Transactional(readOnly = true)
    public Project requireAccessibleProject(UUID projectId, String currentUsername, boolean isAdmin) {
        Project project = findProjectOrThrow(projectId);
        if (!isAdmin) {
            User user = findUserByUsernameOrThrow(currentUsername);
            if (!accessRepository.existsByIdUserIdAndIdProjectId(user.getId(), projectId)) {
                throw new AccessDeniedException("You do not have access to this project.");
            }
        }
        return project;
    }

    public PortRangeResponse getPortRange() {
        MockalatteProperties.WireMockProps wmProps = properties.wiremock();
        int minPort = wmProps != null ? wmProps.minPort() : 9000;
        int maxPort = wmProps != null ? wmProps.maxPort() : 9009;
        return new PortRangeResponse(minPort, maxPort);
    }

    @Transactional(readOnly = true)
    public PortCheckResponse checkPort(Integer port, UUID excludeProjectId) {
        MockalatteProperties.WireMockProps wmProps = properties.wiremock();
        PortRangeResponse range = getPortRange();
        int minPort = range.minPort();
        int maxPort = range.maxPort();
        List<Integer> reserved = wmProps != null && wmProps.reservedPorts() != null
                ? wmProps.reservedPorts()
                : List.of(8080);

        if (port == null || port < minPort || port > maxPort) {
            return new PortCheckResponse(false, "Port must be between " + minPort + " and " + maxPort + ".");
        }
        if (reserved.contains(port)) {
            return new PortCheckResponse(false, "Port " + port + " is reserved for the Mockalatte management app.");
        }

        boolean usedInDb = excludeProjectId == null
                ? projectRepository.existsByPort(port)
                : projectRepository.existsByPortAndIdNot(port, excludeProjectId);
        if (usedInDb) {
            return new PortCheckResponse(false, "Port " + port + " is already assigned to another project.");
        }

        if (excludeProjectId != null) {
            Project existing = projectRepository.findById(excludeProjectId).orElse(null);
            if (existing != null && port.equals(existing.getPort())) {
                return new PortCheckResponse(true, "Port " + port + " is currently assigned to this project.");
            }
        }

        if (!isOsPortAvailable(port)) {
            return new PortCheckResponse(false, "Port " + port + " is currently in use by another OS process.");
        }

        return new PortCheckResponse(true, "Port " + port + " is available.");
    }

    @Transactional
    public ProjectResponse createProject(CreateProjectRequest req) {
        String name = req.name().trim();
        if (projectRepository.existsByNameIgnoreCase(name)) {
            throw new IllegalArgumentException("Project name '" + name + "' is already used.");
        }

        PortCheckResponse portCheck = checkPort(req.port(), null);
        if (!portCheck.available()) {
            throw new IllegalArgumentException(portCheck.message());
        }

        Project project = new Project();
        project.setName(name);
        project.setPort(req.port());
        project.setDescription(req.description() != null ? req.description().trim() : null);
        project.setEnabled(req.enabled());

        Project saved = projectRepository.save(project);
        wireMockManager.syncProject(saved);
        return toResponse(saved);
    }

    @Transactional
    public ProjectResponse updateProject(UUID id, UpdateProjectRequest req) {
        Project project = findProjectOrThrow(id);
        String name = req.name().trim();

        if (projectRepository.existsByNameIgnoreCaseAndIdNot(name, id)) {
            throw new IllegalArgumentException("Project name '" + name + "' is already used.");
        }

        PortCheckResponse portCheck = checkPort(req.port(), id);
        if (!portCheck.available()) {
            throw new IllegalArgumentException(portCheck.message());
        }

        project.setName(name);
        project.setPort(req.port());
        project.setDescription(req.description() != null ? req.description().trim() : null);
        project.setEnabled(req.enabled());

        Project saved = projectRepository.save(project);
        wireMockManager.syncProject(saved);
        return toResponse(saved);
    }

    @Transactional
    public void deleteProject(UUID id) {
        Project project = findProjectOrThrow(id);
        wireMockManager.stopProject(id);
        requestLogService.clearLogs(id);
        mockStubRepository.deleteByProjectId(id);
        accessRepository.deleteByIdProjectId(id);
        projectRepository.delete(project);
    }

    private ProjectResponse toResponse(Project project) {
        long activeCount = mockStubRepository.countByProjectIdAndEnabledTrue(project.getId());
        long totalCount = mockStubRepository.countByProjectId(project.getId());
        boolean running = wireMockManager.isRunning(project.getId());
        return ProjectResponse.from(project, running, activeCount, totalCount);
    }

    private Project findProjectOrThrow(UUID id) {
        return projectRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Project not found: " + id));
    }

    private User findUserByUsernameOrThrow(String username) {
        return userRepository.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + username));
    }

    private boolean isOsPortAvailable(int port) {
        try (ServerSocket socket = new ServerSocket(port, 1, InetAddress.getLoopbackAddress())) {
            socket.setReuseAddress(true);
            return true;
        } catch (IOException ex) {
            return false;
        }
    }
}
