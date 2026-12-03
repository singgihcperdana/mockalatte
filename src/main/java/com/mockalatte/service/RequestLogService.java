package com.mockalatte.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mockalatte.config.MockalatteProperties;
import com.mockalatte.dto.response.GlobalRequestLogEntry;
import com.mockalatte.dto.response.ProjectResponse;
import com.mockalatte.dto.response.RequestLogEntry;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Deque;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedDeque;
import java.util.stream.Stream;

@Service
@Slf4j
@RequiredArgsConstructor
public class RequestLogService {

    private final ObjectMapper objectMapper;
    private final MockalatteProperties properties;

    private final ConcurrentHashMap<UUID, ConcurrentLinkedDeque<RequestLogEntry>> cache = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<UUID, Object> fileLocks = new ConcurrentHashMap<>();

    public void record(UUID projectId, RequestLogEntry fullEntry) {
        appendToJsonl(projectId, fullEntry);

        RequestLogEntry previewEntry = toPreviewEntry(fullEntry);
        ConcurrentLinkedDeque<RequestLogEntry> deque = cache.computeIfAbsent(projectId, k -> new ConcurrentLinkedDeque<>());
        deque.addFirst(previewEntry);

        int maxEntries = getMaxCacheEntries();
        while (deque.size() > maxEntries) {
            deque.pollLast();
        }
    }

    public List<GlobalRequestLogEntry> getGlobalLogs(List<ProjectResponse> projects, String filter, UUID stubId) {
        if (projects == null || projects.isEmpty()) {
            return List.of();
        }
        int limit = getMaxCacheEntries();
        return projects.stream()
                .flatMap(project -> getLogs(project.id(), filter, stubId).stream()
                        .map(entry -> GlobalRequestLogEntry.from(project, entry)))
                .sorted(Comparator.comparing(GlobalRequestLogEntry::time, Comparator.nullsLast(Comparator.reverseOrder())))
                .limit(limit)
                .toList();
    }

    public List<RequestLogEntry> getLogs(UUID projectId, String filter, UUID stubId) {
        ConcurrentLinkedDeque<RequestLogEntry> deque = cache.computeIfAbsent(projectId, this::hydrateFromLatestFile);
        String normalizedFilter = filter == null ? "all" : filter.trim().toLowerCase();

        return deque.stream()
                .filter(entry -> switch (normalizedFilter) {
                    case "mock" -> stubId != null && entry.matched() && stubId.equals(entry.matchedStubId());
                    case "matched" -> entry.matched();
                    case "unmatched" -> !entry.matched();
                    default -> true;
                })
                .toList();
    }

    public Optional<RequestLogEntry> getFullLog(UUID projectId, UUID logId) {
        Path projectDir = getProjectLogDir(projectId);
        if (Files.isDirectory(projectDir)) {
            try (Stream<Path> files = Files.list(projectDir)) {
                List<Path> sortedFiles = files
                        .filter(p -> p.getFileName().toString().endsWith(".jsonl"))
                        .sorted(Comparator.comparing((Path p) -> p.getFileName().toString()).reversed())
                        .toList();

                for (Path file : sortedFiles) {
                    Optional<RequestLogEntry> found = searchFileForLogId(file, logId);
                    if (found.isPresent()) {
                        return found;
                    }
                }
            } catch (IOException ex) {
                log.warn("Failed to search log files for project {}: {}", projectId, ex.getMessage());
            }
        }

        Deque<RequestLogEntry> deque = cache.get(projectId);
        if (deque == null) {
            return Optional.empty();
        }
        return deque.stream().filter(e -> logId.equals(e.id())).findFirst();
    }

    public void clearLogs(UUID projectId) {
        ConcurrentLinkedDeque<RequestLogEntry> deque = cache.get(projectId);
        if (deque != null) {
            deque.clear();
        }
    }

    private Optional<RequestLogEntry> searchFileForLogId(Path file, UUID logId) throws IOException {
        List<String> lines = Files.readAllLines(file, StandardCharsets.UTF_8);
        for (int i = lines.size() - 1; i >= 0; i--) {
            String line = lines.get(i).trim();
            if (line.isEmpty()) continue;
            try {
                RequestLogEntry entry = objectMapper.readValue(line, RequestLogEntry.class);
                if (logId.equals(entry.id())) {
                    return Optional.of(entry);
                }
            } catch (IOException ignored) {
                // skip malformed line
            }
        }
        return Optional.empty();
    }

    private ConcurrentLinkedDeque<RequestLogEntry> hydrateFromLatestFile(UUID projectId) {
        ConcurrentLinkedDeque<RequestLogEntry> deque = new ConcurrentLinkedDeque<>();
        Path todayFile = getDailyLogFile(projectId, LocalDate.now(ZoneOffset.UTC));
        if (!Files.exists(todayFile)) {
            return deque;
        }
        try {
            List<String> lines = Files.readAllLines(todayFile, StandardCharsets.UTF_8);
            int maxEntries = getMaxCacheEntries();
            int start = Math.max(0, lines.size() - maxEntries);
            List<RequestLogEntry> parsed = new ArrayList<>();
            for (int i = lines.size() - 1; i >= start; i--) {
                String line = lines.get(i).trim();
                if (line.isEmpty()) continue;
                try {
                    parsed.add(toPreviewEntry(objectMapper.readValue(line, RequestLogEntry.class)));
                } catch (IOException ignored) {
                    // skip malformed line
                }
            }
            deque.addAll(parsed);
        } catch (IOException ex) {
            log.warn("Failed to hydrate logs for project {}: {}", projectId, ex.getMessage());
        }
        return deque;
    }

    private void appendToJsonl(UUID projectId, RequestLogEntry entry) {
        Path logFile = getDailyLogFile(projectId, LocalDate.now(ZoneOffset.UTC));
        Object lock = fileLocks.computeIfAbsent(projectId, k -> new Object());
        synchronized (lock) {
            try {
                Files.createDirectories(logFile.getParent());
                String line = objectMapper.writeValueAsString(entry) + System.lineSeparator();
                Files.writeString(logFile, line, StandardCharsets.UTF_8,
                        StandardOpenOption.CREATE, StandardOpenOption.APPEND);
            } catch (IOException ex) {
                log.warn("Failed to write request log for project {}: {}", projectId, ex.getMessage());
            }
        }
    }

    private RequestLogEntry toPreviewEntry(RequestLogEntry entry) {
        int maxBytes = getMaxBodyPreviewBytes();
        TruncatedResult req = truncate(entry.reqBody(), maxBytes);
        TruncatedResult resp = truncate(entry.respBody(), maxBytes);
        if (!req.truncated() && !resp.truncated()) {
            return entry;
        }
        return new RequestLogEntry(
                entry.id(),
                entry.time(),
                entry.method(),
                entry.url(),
                entry.matched(),
                entry.matchedStubId(),
                entry.matchedName(),
                entry.status(),
                entry.latencyMs(),
                entry.reqHeaders(),
                req.text(),
                req.truncated(),
                entry.respHeaders(),
                resp.text(),
                resp.truncated()
        );
    }

    private TruncatedResult truncate(String raw, int maxBytes) {
        if (raw == null || raw.isEmpty()) {
            return new TruncatedResult("", false);
        }
        byte[] bytes = raw.getBytes(StandardCharsets.UTF_8);
        if (bytes.length <= maxBytes) {
            return new TruncatedResult(raw, false);
        }
        String preview = new String(bytes, 0, maxBytes, StandardCharsets.UTF_8);
        return new TruncatedResult(preview, true);
    }

    private Path getProjectLogDir(UUID projectId) {
        String baseDir = properties.logs() != null && properties.logs().dir() != null
                ? properties.logs().dir()
                : "./data/logs";
        return Path.of(baseDir, projectId.toString());
    }

    private Path getDailyLogFile(UUID projectId, LocalDate date) {
        return getProjectLogDir(projectId).resolve("requests-" + date + ".jsonl");
    }

    private int getMaxCacheEntries() {
        return properties.logs() != null && properties.logs().maxCachePerProject() > 0
                ? properties.logs().maxCachePerProject()
                : 300;
    }

    private int getMaxBodyPreviewBytes() {
        return properties.logs() != null && properties.logs().maxBodyPreviewBytes() > 0
                ? properties.logs().maxBodyPreviewBytes()
                : 16384;
    }

    private record TruncatedResult(String text, boolean truncated) {
    }
}
