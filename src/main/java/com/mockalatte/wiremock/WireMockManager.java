package com.mockalatte.wiremock;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.core.WireMockConfiguration;
import com.github.tomakehurst.wiremock.extension.Parameters;
import com.github.tomakehurst.wiremock.extension.ServeEventListener;
import com.github.tomakehurst.wiremock.http.HttpHeader;
import com.github.tomakehurst.wiremock.http.HttpHeaders;
import com.github.tomakehurst.wiremock.stubbing.ServeEvent;
import com.github.tomakehurst.wiremock.stubbing.StubMapping;
import com.mockalatte.dto.response.RequestLogEntry;
import com.mockalatte.entity.MockStub;
import com.mockalatte.entity.Project;
import com.mockalatte.repository.MockStubRepository;
import com.mockalatte.repository.ProjectRepository;
import com.mockalatte.service.RequestLogService;
import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Component
@Slf4j
@RequiredArgsConstructor
public class WireMockManager {

    private final ProjectRepository projectRepository;
    private final MockStubRepository mockStubRepository;
    private final RequestLogService requestLogService;

    private final ConcurrentHashMap<UUID, WireMockServer> servers = new ConcurrentHashMap<>();

    @EventListener(ApplicationReadyEvent.class)
    public void startAllEnabledProjects() {
        List<Project> enabledProjects = projectRepository.findByEnabledTrue();
        for (Project project : enabledProjects) {
            try {
                syncProject(project);
            } catch (Exception ex) {
                log.error("Failed to start WireMock for project '{}' on port {}: {}",
                        project.getName(), project.getPort(), ex.getMessage());
            }
        }
    }

    @PreDestroy
    public void stopAll() {
        servers.keySet().forEach(this::stopProject);
    }

    public synchronized void syncProject(Project project) {
        if (!project.isEnabled()) {
            stopProject(project.getId());
            return;
        }

        WireMockServer existing = servers.get(project.getId());
        if (existing != null && existing.isRunning() && existing.port() == project.getPort()) {
            return;
        }

        stopProject(project.getId());

        WireMockServer server = new WireMockServer(
                WireMockConfiguration.wireMockConfig()
                        .port(project.getPort())
                        .disableRequestJournal()
                        .templatingEnabled(true)
                        .globalTemplating(true)
                        .extensions(
                                new ProjectServeEventListener(project.getId()),
                                new MockalatteTemplateHelpersExtension()
                        )
        );
        server.start();
        servers.put(project.getId(), server);
        log.info("Started WireMock server for project '{}' on port {}", project.getName(), project.getPort());

        List<MockStub> enabledStubs = mockStubRepository
                .findByProjectIdAndEnabledTrueOrderByPriorityAsc(project.getId());
        for (MockStub stub : enabledStubs) {
            addStubToServer(server, stub);
        }
    }

    public synchronized void stopProject(UUID projectId) {
        WireMockServer server = servers.remove(projectId);
        if (server != null && server.isRunning()) {
            int port = server.port();
            server.stop();
            log.info("Stopped WireMock server for project {} on port {}", projectId, port);
        }
    }

    public boolean isRunning(UUID projectId) {
        WireMockServer server = servers.get(projectId);
        return server != null && server.isRunning();
    }

    public Integer getRunningPort(UUID projectId) {
        WireMockServer server = servers.get(projectId);
        return (server != null && server.isRunning()) ? server.port() : null;
    }

    public void syncStub(MockStub stub) {
        WireMockServer server = servers.get(stub.getProjectId());
        if (server == null || !server.isRunning()) {
            return;
        }
        removeStubFromServer(server, stub.getId());
        if (stub.isEnabled()) {
            addStubToServer(server, stub);
        }
    }

    public void removeStub(UUID projectId, UUID stubId) {
        WireMockServer server = servers.get(projectId);
        if (server == null || !server.isRunning()) {
            return;
        }
        removeStubFromServer(server, stubId);
    }

    private void addStubToServer(WireMockServer server, MockStub stub) {
        try {
            StubMapping mapping = StubMapping.buildFrom(stub.getMappingJson());
            mapping.setId(stub.getId());
            mapping.setName(stub.getName());
            server.addStubMapping(mapping);
        } catch (Exception ex) {
            log.warn("Failed to load stub '{}' ({}) into WireMock: {}", stub.getName(), stub.getId(), ex.getMessage());
        }
    }

    private void removeStubFromServer(WireMockServer server, UUID stubId) {
        server.getStubMappings().stream()
                .filter(m -> stubId.equals(m.getId()))
                .findFirst()
                .ifPresent(server::removeStubMapping);
    }

    private Map<String, List<String>> toHeaderMap(HttpHeaders headers) {
        Map<String, List<String>> map = new LinkedHashMap<>();
        if (headers == null) {
            return map;
        }
        for (HttpHeader header : headers.all()) {
            map.put(header.key(), header.values());
        }
        return map;
    }

    private class ProjectServeEventListener implements ServeEventListener {

        private final UUID projectId;

        private ProjectServeEventListener(UUID projectId) {
            this.projectId = projectId;
        }

        @Override
        public String getName() {
            return "mockalatte-request-logger";
        }

        @Override
        public void afterComplete(ServeEvent serveEvent, Parameters parameters) {
            StubMapping stub = serveEvent.getStubMapping();
            boolean matched = serveEvent.getWasMatched() && stub != null;

            RequestLogEntry entry = new RequestLogEntry(
                    serveEvent.getId() != null ? serveEvent.getId() : UUID.randomUUID(),
                    Instant.now(),
                    serveEvent.getRequest().getMethod().getName(),
                    serveEvent.getRequest().getUrl(),
                    matched,
                    matched ? stub.getId() : null,
                    matched ? stub.getName() : null,
                    serveEvent.getResponse().getStatus(),
                    serveEvent.getTiming().getTotalTime(),
                    toHeaderMap(serveEvent.getRequest().getHeaders()),
                    serveEvent.getRequest().getBodyAsString(),
                    false,
                    toHeaderMap(serveEvent.getResponse().getHeaders()),
                    serveEvent.getResponse().getBodyAsString(),
                    false
            );
            requestLogService.record(projectId, entry);
        }
    }
}
