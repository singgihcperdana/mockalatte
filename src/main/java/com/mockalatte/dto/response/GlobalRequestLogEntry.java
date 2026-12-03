package com.mockalatte.dto.response;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public record GlobalRequestLogEntry(
        UUID id,
        UUID projectId,
        String projectName,
        int projectPort,
        Instant time,
        String method,
        String url,
        boolean matched,
        UUID matchedStubId,
        String matchedName,
        int status,
        int latencyMs,
        Map<String, List<String>> reqHeaders,
        String reqBody,
        boolean reqBodyTruncated,
        Map<String, List<String>> respHeaders,
        String respBody,
        boolean respBodyTruncated
) {
    public static GlobalRequestLogEntry from(ProjectResponse project, RequestLogEntry entry) {
        return new GlobalRequestLogEntry(
                entry.id(),
                project.id(),
                project.name(),
                project.port(),
                entry.time(),
                entry.method(),
                entry.url(),
                entry.matched(),
                entry.matchedStubId(),
                entry.matchedName(),
                entry.status(),
                entry.latencyMs(),
                entry.reqHeaders(),
                entry.reqBody(),
                entry.reqBodyTruncated(),
                entry.respHeaders(),
                entry.respBody(),
                entry.respBodyTruncated()
        );
    }
}
