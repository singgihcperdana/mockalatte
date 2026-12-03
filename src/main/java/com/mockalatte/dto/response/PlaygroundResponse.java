package com.mockalatte.dto.response;

import java.util.List;
import java.util.Map;
import java.util.UUID;

public record PlaygroundResponse(
        int status,
        long latencyMs,
        boolean matched,
        UUID matchedStubId,
        String matchedName,
        Map<String, List<String>> headers,
        String body
) {
}
