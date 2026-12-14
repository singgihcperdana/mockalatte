package com.mockalatte.controller;

import com.mockalatte.dto.request.SaveMockStubRequest;
import com.mockalatte.dto.response.ApiResponse;
import com.mockalatte.dto.response.MockStubResponse;
import com.mockalatte.service.MockStubService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

import static com.mockalatte.security.SecurityUtils.isAdmin;

@RestController
@RequestMapping("/api/projects/{projectId}/stubs")
public class MockStubController {

    private final MockStubService mockStubService;

    public MockStubController(MockStubService mockStubService) {
        this.mockStubService = mockStubService;
    }

    @GetMapping
    public ApiResponse<List<MockStubResponse>> listStubs(
            @PathVariable UUID projectId,
            Authentication authentication
    ) {
        return ApiResponse.ok(mockStubService.listStubs(projectId, authentication.getName(), isAdmin(authentication)));
    }

    @GetMapping("/{stubId}")
    public ApiResponse<MockStubResponse> getStub(
            @PathVariable UUID projectId,
            @PathVariable UUID stubId,
            Authentication authentication
    ) {
        return ApiResponse.ok(mockStubService.getStub(projectId, stubId, authentication.getName(), isAdmin(authentication)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<MockStubResponse>> createStub(
            @PathVariable UUID projectId,
            @Valid @RequestBody SaveMockStubRequest request,
            Authentication authentication
    ) {
        MockStubResponse created = mockStubService.createStub(
                projectId, request, authentication.getName(), isAdmin(authentication));
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.created(created));
    }

    @PutMapping("/{stubId}")
    public ApiResponse<MockStubResponse> updateStub(
            @PathVariable UUID projectId,
            @PathVariable UUID stubId,
            @Valid @RequestBody SaveMockStubRequest request,
            Authentication authentication
    ) {
        return ApiResponse.ok(mockStubService.updateStub(
                projectId, stubId, request, authentication.getName(), isAdmin(authentication)));
    }

    @PatchMapping("/{stubId}/toggle")
    public ApiResponse<MockStubResponse> toggleStub(
            @PathVariable UUID projectId,
            @PathVariable UUID stubId,
            Authentication authentication
    ) {
        return ApiResponse.ok(mockStubService.toggleStub(
                projectId, stubId, authentication.getName(), isAdmin(authentication)));
    }

    @PostMapping("/{stubId}/duplicate")
    public ResponseEntity<ApiResponse<MockStubResponse>> duplicateStub(
            @PathVariable UUID projectId,
            @PathVariable UUID stubId,
            Authentication authentication
    ) {
        MockStubResponse duplicated = mockStubService.duplicateStub(
                projectId, stubId, authentication.getName(), isAdmin(authentication));
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.created(duplicated));
    }

    @DeleteMapping("/{stubId}")
    public ApiResponse<Void> deleteStub(
            @PathVariable UUID projectId,
            @PathVariable UUID stubId,
            Authentication authentication
    ) {
        mockStubService.deleteStub(projectId, stubId, authentication.getName(), isAdmin(authentication));
        return ApiResponse.ok(null);
    }
}
