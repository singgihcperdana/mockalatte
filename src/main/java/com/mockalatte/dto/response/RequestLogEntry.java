package com.mockalatte.dto.response;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public record RequestLogEntry(
        UUID id,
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
}
