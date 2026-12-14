package com.mockalatte.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.github.tomakehurst.wiremock.stubbing.StubMapping;
import com.mockalatte.dto.request.SaveMockStubRequest;
import com.mockalatte.dto.response.MockStubResponse;
import com.mockalatte.entity.MockStub;
import com.mockalatte.repository.MockStubRepository;
import com.mockalatte.wiremock.WireMockManager;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class MockStubService {

    private final MockStubRepository mockStubRepository;
    private final ProjectService projectService;
    private final WireMockManager wireMockManager;
    private final ObjectMapper objectMapper;

    @Transactional(readOnly = true)
    public List<MockStubResponse> listStubs(UUID projectId, String username, boolean isAdmin) {
        projectService.requireAccessibleProject(projectId, username, isAdmin);
        return mockStubRepository.findByProjectIdOrderByPriorityAscNameAsc(projectId).stream()
                .map(MockStubResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public MockStubResponse getStub(UUID projectId, UUID stubId, String username, boolean isAdmin) {
        projectService.requireAccessibleProject(projectId, username, isAdmin);
        return MockStubResponse.from(findStubOrThrow(projectId, stubId));
    }

    @Transactional
    public MockStubResponse createStub(UUID projectId, SaveMockStubRequest req, String username, boolean isAdmin) {
        projectService.requireAccessibleProject(projectId, username, isAdmin);
        validateUniqueMockName(projectId, req.name(), null);
        validateMappingJson(req.mappingJson());

        MockStub stub = new MockStub();
        stub.setProjectId(projectId);
        applyRequest(stub, req);

        MockStub saved = mockStubRepository.save(stub);
        saved.setMappingJson(withStubIdInMappingJson(saved.getId(), saved.getMappingJson()));
        saved = mockStubRepository.save(saved);
        wireMockManager.syncStub(saved);
        return MockStubResponse.from(saved);
    }

    @Transactional
    public MockStubResponse updateStub(UUID projectId, UUID stubId, SaveMockStubRequest req, String username, boolean isAdmin) {
        projectService.requireAccessibleProject(projectId, username, isAdmin);
        validateUniqueMockName(projectId, req.name(), stubId);
        validateMappingJson(req.mappingJson());

        MockStub stub = findStubOrThrow(projectId, stubId);
        applyRequest(stub, req);
        stub.setMappingJson(withStubIdInMappingJson(stub.getId(), req.mappingJson()));

        MockStub saved = mockStubRepository.save(stub);
        wireMockManager.syncStub(saved);
        return MockStubResponse.from(saved);
    }

    @Transactional
    public MockStubResponse duplicateStub(UUID projectId, UUID stubId, String username, boolean isAdmin) {
        projectService.requireAccessibleProject(projectId, username, isAdmin);
        MockStub source = findStubOrThrow(projectId, stubId);

        MockStub copy = new MockStub();
        copy.setProjectId(projectId);
        copy.setName(buildDuplicateName(projectId, source.getName()));
        copy.setPriority(source.getPriority());
        copy.setMethod(source.getMethod());
        copy.setUrlMatchType(source.getUrlMatchType());
        copy.setUrlPattern(source.getUrlPattern());
        copy.setStatusCode(source.getStatusCode());
        copy.setDelayMs(source.getDelayMs());
        copy.setEnabled(source.isEnabled());
        copy.setMappingJson(source.getMappingJson());

        MockStub saved = mockStubRepository.save(copy);
        saved.setMappingJson(withStubIdInMappingJson(saved.getId(), saved.getMappingJson()));
        saved = mockStubRepository.save(saved);
        wireMockManager.syncStub(saved);
        return MockStubResponse.from(saved);
    }

    private String buildDuplicateName(UUID projectId, String originalName) {
        String base = originalName == null ? "Mock" : originalName.trim();
        String candidate = base + " (Copy)";
        if (!mockStubRepository.existsByProjectIdAndNameIgnoreCase(projectId, candidate)) {
            return candidate;
        }
        int index = 2;
        while (mockStubRepository.existsByProjectIdAndNameIgnoreCase(projectId, base + " (Copy " + index + ")")) {
            index++;
        }
        return base + " (Copy " + index + ")";
    }

    @Transactional
    public MockStubResponse toggleStub(UUID projectId, UUID stubId, String username, boolean isAdmin) {
        projectService.requireAccessibleProject(projectId, username, isAdmin);
        MockStub stub = findStubOrThrow(projectId, stubId);
        stub.setEnabled(!stub.isEnabled());

        MockStub saved = mockStubRepository.save(stub);
        wireMockManager.syncStub(saved);
        return MockStubResponse.from(saved);
    }

    @Transactional
    public void deleteStub(UUID projectId, UUID stubId, String username, boolean isAdmin) {
        projectService.requireAccessibleProject(projectId, username, isAdmin);
        MockStub stub = findStubOrThrow(projectId, stubId);
        wireMockManager.removeStub(projectId, stubId);
        mockStubRepository.delete(stub);
    }

    private MockStub findStubOrThrow(UUID projectId, UUID stubId) {
        return mockStubRepository.findByIdAndProjectId(stubId, projectId)
                .orElseThrow(() -> new IllegalArgumentException("Mock stub not found: " + stubId));
    }

    private void applyRequest(MockStub stub, SaveMockStubRequest req) {
        stub.setName(req.name().trim());
        stub.setPriority(req.priority() != null ? req.priority() : 1);
        stub.setMethod(req.method().trim().toUpperCase());
        stub.setUrlMatchType(req.urlMatchType().trim());
        stub.setUrlPattern(req.urlPattern().trim());
        stub.setStatusCode(req.statusCode());
        stub.setDelayMs(req.delayMs() != null ? req.delayMs() : 0);
        stub.setEnabled(req.enabled());
        stub.setMappingJson(req.mappingJson());
    }

    private String withStubIdInMappingJson(UUID stubId, String mappingJson) {
        try {
            JsonNode node = objectMapper.readTree(mappingJson);
            if (node instanceof ObjectNode orig) {
                ObjectNode ordered = objectMapper.createObjectNode();
                ordered.put("id", stubId.toString());
                orig.fields().forEachRemaining(entry -> {
                    if (!"id".equals(entry.getKey())) {
                        ordered.set(entry.getKey(), entry.getValue());
                    }
                });
                return objectMapper.writeValueAsString(ordered);
            }
        } catch (Exception ignored) {
            // keep validated mappingJson as-is if unexpected JSON structure
        }
        return mappingJson;
    }

    private void validateUniqueMockName(UUID projectId, String rawName, UUID excludeStubId) {
        String trimmed = rawName == null ? "" : rawName.trim();
        boolean duplicate = excludeStubId == null
                ? mockStubRepository.existsByProjectIdAndNameIgnoreCase(projectId, trimmed)
                : mockStubRepository.existsByProjectIdAndNameIgnoreCaseAndIdNot(projectId, trimmed, excludeStubId);
        if (duplicate) {
            throw new IllegalArgumentException("Mock name \"" + trimmed + "\" already exists in this project.");
        }
    }

    private void validateMappingJson(String mappingJson) {
        try {
            StubMapping.buildFrom(mappingJson);
        } catch (Exception ex) {
            throw new IllegalArgumentException("Invalid WireMock mapping JSON: " + ex.getMessage());
        }
    }
}
