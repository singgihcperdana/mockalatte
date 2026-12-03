package com.mockalatte.service;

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
        validateMappingJson(req.mappingJson());

        MockStub stub = new MockStub();
        stub.setProjectId(projectId);
        applyRequest(stub, req);

        MockStub saved = mockStubRepository.save(stub);
        wireMockManager.syncStub(saved);
        return MockStubResponse.from(saved);
    }

    @Transactional
    public MockStubResponse updateStub(UUID projectId, UUID stubId, SaveMockStubRequest req, String username, boolean isAdmin) {
        projectService.requireAccessibleProject(projectId, username, isAdmin);
        validateMappingJson(req.mappingJson());

        MockStub stub = findStubOrThrow(projectId, stubId);
        applyRequest(stub, req);

        MockStub saved = mockStubRepository.save(stub);
        wireMockManager.syncStub(saved);
        return MockStubResponse.from(saved);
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

    private void validateMappingJson(String mappingJson) {
        try {
            StubMapping.buildFrom(mappingJson);
        } catch (Exception ex) {
            throw new IllegalArgumentException("Invalid WireMock mapping JSON: " + ex.getMessage());
        }
    }
}
