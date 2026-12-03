package com.mockalatte.wiremock;

import com.mockalatte.dto.response.RequestLogEntry;
import com.mockalatte.entity.MockStub;
import com.mockalatte.entity.Project;
import com.mockalatte.repository.MockStubRepository;
import com.mockalatte.repository.ProjectRepository;
import com.mockalatte.service.RequestLogService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
class WireMockManagerIntegrationTest {

    @Autowired
    private WireMockManager wireMockManager;

    @Autowired
    private RequestLogService requestLogService;

    @Autowired
    private ProjectRepository projectRepository;

    @Autowired
    private MockStubRepository mockStubRepository;

    private Project projectA;
    private Project projectB;

    @BeforeEach
    void setUp() {
        mockStubRepository.deleteAllInBatch();
        projectRepository.deleteAllInBatch();

        projectA = new Project();
        projectA.setName("service-a");
        projectA.setPort(19101);
        projectA.setEnabled(true);
        projectA = projectRepository.save(projectA);

        projectB = new Project();
        projectB.setName("service-b");
        projectB.setPort(19102);
        projectB.setEnabled(true);
        projectB = projectRepository.save(projectB);
    }

    @AfterEach
    void tearDown() {
        wireMockManager.stopProject(projectA.getId());
        wireMockManager.stopProject(projectB.getId());
        requestLogService.clearLogs(projectA.getId());
        requestLogService.clearLogs(projectB.getId());
    }

    @Test
    void multiPortWireMock_servesStubsIndependently_andLogsMatchedAndUnmatchedRequests() throws Exception {
        wireMockManager.syncProject(projectA);
        wireMockManager.syncProject(projectB);

        assertThat(wireMockManager.isRunning(projectA.getId())).isTrue();
        assertThat(wireMockManager.isRunning(projectB.getId())).isTrue();

        MockStub stubA = new MockStub();
        stubA.setProjectId(projectA.getId());
        stubA.setName("Get A");
        stubA.setPriority(1);
        stubA.setMethod("GET");
        stubA.setUrlMatchType("urlPath");
        stubA.setUrlPattern("/api/a");
        stubA.setStatusCode(200);
        stubA.setDelayMs(0);
        stubA.setEnabled(true);
        stubA.setMappingJson("""
                {
                  "request": { "method": "GET", "urlPath": "/api/a" },
                  "response": { "status": 200, "jsonBody": { "service": "A" } }
                }
                """);
        stubA = mockStubRepository.save(stubA);
        wireMockManager.syncStub(stubA);

        MockStub stubB = new MockStub();
        stubB.setProjectId(projectB.getId());
        stubB.setName("Get B");
        stubB.setPriority(1);
        stubB.setMethod("GET");
        stubB.setUrlMatchType("urlPath");
        stubB.setUrlPattern("/api/b");
        stubB.setStatusCode(200);
        stubB.setDelayMs(0);
        stubB.setEnabled(true);
        stubB.setMappingJson("""
                {
                  "request": { "method": "GET", "urlPath": "/api/b" },
                  "response": { "status": 200, "jsonBody": { "service": "B" } }
                }
                """);
        stubB = mockStubRepository.save(stubB);
        wireMockManager.syncStub(stubB);

        HttpClient client = HttpClient.newHttpClient();

        HttpResponse<String> respA = client.send(
                HttpRequest.newBuilder(URI.create("http://localhost:19101/api/a")).GET().build(),
                HttpResponse.BodyHandlers.ofString()
        );
        assertThat(respA.statusCode()).isEqualTo(200);
        assertThat(respA.body()).contains("\"A\"");

        HttpResponse<String> unmatchedA = client.send(
                HttpRequest.newBuilder(URI.create("http://localhost:19101/api/unknown")).GET().build(),
                HttpResponse.BodyHandlers.ofString()
        );
        assertThat(unmatchedA.statusCode()).isEqualTo(404);

        HttpResponse<String> respB = client.send(
                HttpRequest.newBuilder(URI.create("http://localhost:19102/api/b")).GET().build(),
                HttpResponse.BodyHandlers.ofString()
        );
        assertThat(respB.statusCode()).isEqualTo(200);
        assertThat(respB.body()).contains("\"B\"");

        List<RequestLogEntry> allLogsA = requestLogService.getLogs(projectA.getId(), "all", null);
        assertThat(allLogsA).hasSize(2);

        List<RequestLogEntry> mockLogsA = requestLogService.getLogs(projectA.getId(), "mock", stubA.getId());
        assertThat(mockLogsA).hasSize(1);
        assertThat(mockLogsA.get(0).matched()).isTrue();
        assertThat(mockLogsA.get(0).matchedStubId()).isEqualTo(stubA.getId());

        List<RequestLogEntry> unmatchedLogsA = requestLogService.getLogs(projectA.getId(), "unmatched", null);
        assertThat(unmatchedLogsA).hasSize(1);
        assertThat(unmatchedLogsA.get(0).status()).isEqualTo(404);

        requestLogService.clearLogs(projectA.getId());
        assertThat(requestLogService.getLogs(projectA.getId(), "all", null)).isEmpty();
    }
}
