package com.mockalatte.service;

import com.mockalatte.dto.request.PlaygroundRequest;
import com.mockalatte.dto.response.PlaygroundResponse;
import com.mockalatte.dto.response.RequestLogEntry;
import com.mockalatte.entity.Project;
import com.mockalatte.wiremock.WireMockManager;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PlaygroundService {

    private static final Set<String> RESTRICTED_HEADERS = Set.of(
            "host", "content-length", "connection", "transfer-encoding", "upgrade"
    );

    private final ProjectService projectService;
    private final WireMockManager wireMockManager;
    private final RequestLogService requestLogService;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .build();

    public PlaygroundResponse execute(
            UUID projectId,
            PlaygroundRequest request,
            String currentUsername,
            boolean isAdmin
    ) {
        Project project = projectService.requireAccessibleProject(projectId, currentUsername, isAdmin);
        Integer runningPort = wireMockManager.getRunningPort(projectId);
        if (!project.isEnabled() || runningPort == null) {
            throw new IllegalStateException(
                    "Project \"" + project.getName() + "\" (:" + project.getPort() + ") is inactive — mock server port is stopped."
            );
        }

        String method = request.method().trim().toUpperCase(Locale.ROOT);
        String rawPath = request.pathAndQuery() == null ? "/" : request.pathAndQuery().trim();
        if (rawPath.isEmpty()) {
            rawPath = "/";
        }
        if (!rawPath.startsWith("/")) {
            rawPath = "/" + rawPath;
        }

        URI targetUri = URI.create("http://127.0.0.1:" + runningPort + rawPath);
        HttpRequest.Builder reqBuilder = HttpRequest.newBuilder(targetUri)
                .timeout(Duration.ofSeconds(15));

        if (request.headers() != null) {
            for (Map.Entry<String, String> entry : request.headers().entrySet()) {
                String key = entry.getKey() == null ? "" : entry.getKey().trim();
                if (!key.isEmpty() && !RESTRICTED_HEADERS.contains(key.toLowerCase(Locale.ROOT))) {
                    reqBuilder.header(key, entry.getValue() == null ? "" : entry.getValue());
                }
            }
        }

        String body = request.body();
        boolean hasBody = body != null && !body.isEmpty();
        HttpRequest.BodyPublisher publisher = hasBody
                ? HttpRequest.BodyPublishers.ofString(body)
                : HttpRequest.BodyPublishers.noBody();
        reqBuilder.method(method, publisher);

        long startNs = System.nanoTime();
        try {
            HttpResponse<String> response = httpClient.send(reqBuilder.build(), HttpResponse.BodyHandlers.ofString());
            long latencyMs = Math.max(1L, (System.nanoTime() - startNs) / 1_000_000L);

            Map<String, List<String>> respHeaders = new LinkedHashMap<>();
            UUID matchedStubId = null;
            String matchedName = null;

            for (Map.Entry<String, List<String>> entry : response.headers().map().entrySet()) {
                String key = entry.getKey();
                if (key == null || key.startsWith(":")) {
                    continue;
                }
                if ("matched-stub-id".equalsIgnoreCase(key)) {
                    if (entry.getValue() != null && !entry.getValue().isEmpty()) {
                        try {
                            matchedStubId = UUID.fromString(entry.getValue().get(0).trim());
                        } catch (IllegalArgumentException ignored) {
                            // ignore non-UUID header value
                        }
                    }
                    continue;
                }
                if ("matched-stub-name".equalsIgnoreCase(key)) {
                    if (entry.getValue() != null && !entry.getValue().isEmpty()) {
                        matchedName = entry.getValue().get(0);
                    }
                    continue;
                }
                respHeaders.put(key, entry.getValue());
            }

            if (matchedStubId == null) {
                String expectedUrl = rawPath;
                RequestLogEntry matchedEntry = null;
                for (int attempt = 0; attempt < 10; attempt++) {
                    List<RequestLogEntry> recent = requestLogService.getLogs(projectId, "all", null);
                    matchedEntry = recent.stream()
                            .limit(5)
                            .filter(e -> method.equalsIgnoreCase(e.method()) && expectedUrl.equals(e.url()))
                            .findFirst()
                            .orElse(null);
                    if (matchedEntry != null) {
                        break;
                    }
                    Thread.sleep(15);
                }
                if (matchedEntry != null && matchedEntry.matched()) {
                    matchedStubId = matchedEntry.matchedStubId();
                    matchedName = matchedEntry.matchedName();
                }
            }

            boolean matched = matchedStubId != null;
            return new PlaygroundResponse(
                    response.statusCode(),
                    latencyMs,
                    matched,
                    matchedStubId,
                    matchedName,
                    respHeaders,
                    response.body() == null ? "" : response.body()
            );
        } catch (HttpTimeoutException ex) {
            throw new ResponseStatusException(
                    HttpStatus.GATEWAY_TIMEOUT,
                    "Playground request timed out after 15s. Use Copy cURL or an external client to test longer delays."
            );
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Playground request was interrupted.");
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to call mock server on port " + runningPort + ": " + ex.getMessage());
        }
    }
}
