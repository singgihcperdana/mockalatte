package com.mockalatte.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mockalatte.dto.request.CreateProjectRequest;
import com.mockalatte.dto.request.SaveMockStubRequest;
import com.mockalatte.entity.User;
import com.mockalatte.entity.UserProjectAccess;
import com.mockalatte.entity.UserRole;
import com.mockalatte.repository.MockStubRepository;
import com.mockalatte.repository.ProjectRepository;
import com.mockalatte.repository.UserProjectAccessRepository;
import com.mockalatte.repository.UserRepository;
import com.mockalatte.service.ProjectService;
import com.mockalatte.service.RequestLogService;
import com.mockalatte.wiremock.WireMockManager;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class MockStubAndLogControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private ProjectService projectService;

    @Autowired
    private WireMockManager wireMockManager;

    @Autowired
    private RequestLogService requestLogService;

    @Autowired
    private MockStubRepository mockStubRepository;

    @Autowired
    private ProjectRepository projectRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private UserProjectAccessRepository accessRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private UUID projectId;
    private UUID otherProjectId;

    @BeforeEach
    void setUp() {
        mockStubRepository.deleteAllInBatch();
        accessRepository.deleteAllInBatch();
        userRepository.deleteAllInBatch();
        projectRepository.deleteAllInBatch();

        projectId = projectService.createProject(
                new CreateProjectRequest("orders", 19201, "Orders mock", true)
        ).id();

        otherProjectId = projectService.createProject(
                new CreateProjectRequest("billing", 19202, "Billing mock", false)
        ).id();

        User dev = new User();
        dev.setUsername("singgih");
        dev.setPasswordHash(passwordEncoder.encode("dev123"));
        dev.setRole(UserRole.DEVELOPER);
        dev.setEnabled(true);
        dev = userRepository.save(dev);

        accessRepository.save(new UserProjectAccess(dev.getId(), projectId));
    }

    @AfterEach
    void tearDown() {
        wireMockManager.stopProject(projectId);
        wireMockManager.stopProject(otherProjectId);
        requestLogService.clearLogs(projectId);
        requestLogService.clearLogs(otherProjectId);
    }

    @Test
    void stubCrudToggle_syncsLiveWireMock_andLogsAreQueryable() throws Exception {
        String mappingJson = """
                {
                  "name": "Get Order",
                  "priority": 1,
                  "request": { "method": "GET", "urlPath": "/api/orders/1" },
                  "response": { "status": 200, "jsonBody": { "orderId": 1 } }
                }
                """;
        SaveMockStubRequest createReq = new SaveMockStubRequest(
                "Get Order", 1, "GET", "urlPath", "/api/orders/1", 200, 0, true, mappingJson
        );

        // Assigned developer can create stub
        MvcResult createResult = mockMvc.perform(post("/api/projects/{projectId}/stubs", projectId)
                        .with(user("singgih").roles("DEVELOPER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value(201))
                .andExpect(jsonPath("$.data.name").value("Get Order"))
                .andReturn();

        JsonNode createdData = objectMapper.readTree(createResult.getResponse().getContentAsString()).get("data");
        UUID stubId = UUID.fromString(createdData.get("id").asText());

        // Unassigned developer gets 403
        mockMvc.perform(get("/api/projects/{projectId}/stubs", otherProjectId)
                        .with(user("singgih").roles("DEVELOPER")))
                .andExpect(status().isForbidden());

        // Hit live WireMock server on port 19201
        HttpClient client = HttpClient.newHttpClient();
        HttpResponse<String> liveResp = client.send(
                HttpRequest.newBuilder(URI.create("http://localhost:19201/api/orders/1")).GET().build(),
                HttpResponse.BodyHandlers.ofString()
        );
        assertThat(liveResp.statusCode()).isEqualTo(200);
        assertThat(liveResp.body()).contains("\"orderId\"");

        // Toggle stub OFF -> live server returns 404
        mockMvc.perform(patch("/api/projects/{projectId}/stubs/{stubId}/toggle", projectId, stubId)
                        .with(user("singgih").roles("DEVELOPER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.enabled").value(false));

        HttpResponse<String> disabledResp = client.send(
                HttpRequest.newBuilder(URI.create("http://localhost:19201/api/orders/1")).GET().build(),
                HttpResponse.BodyHandlers.ofString()
        );
        assertThat(disabledResp.statusCode()).isEqualTo(404);

        // Update stub back to enabled with 201 status
        String updatedMapping = """
                {
                  "name": "Get Order V2",
                  "priority": 1,
                  "request": { "method": "GET", "urlPath": "/api/orders/1" },
                  "response": { "status": 201, "jsonBody": { "orderId": 2 } }
                }
                """;
        SaveMockStubRequest updateReq = new SaveMockStubRequest(
                "Get Order V2", 1, "GET", "urlPath", "/api/orders/1", 201, 0, true, updatedMapping
        );
        mockMvc.perform(put("/api/projects/{projectId}/stubs/{stubId}", projectId, stubId)
                        .with(user("singgih").roles("DEVELOPER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.statusCode").value(201));

        // Logs endpoint returns both matched and unmatched events
        MvcResult logsResult = mockMvc.perform(get("/api/projects/{projectId}/logs", projectId)
                        .param("filter", "mock")
                        .param("stubId", stubId.toString())
                        .with(user("singgih").roles("DEVELOPER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andReturn();

        String logId = objectMapper.readTree(logsResult.getResponse().getContentAsString())
                .get("data").get(0).get("id").asText();

        mockMvc.perform(get("/api/projects/{projectId}/logs/{logId}", projectId, logId)
                        .with(user("singgih").roles("DEVELOPER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(logId));

        mockMvc.perform(delete("/api/projects/{projectId}/logs", projectId)
                        .with(user("singgih").roles("DEVELOPER")))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/projects/{projectId}/logs", projectId)
                        .with(user("singgih").roles("DEVELOPER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(0)));

        // Delete stub
        mockMvc.perform(delete("/api/projects/{projectId}/stubs/{stubId}", projectId, stubId)
                        .with(user("singgih").roles("DEVELOPER")))
                .andExpect(status().isOk());
    }
}
