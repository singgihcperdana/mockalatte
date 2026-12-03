package com.mockalatte.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

@ConfigurationProperties(prefix = "mockalatte")
public record MockalatteProperties(
        WireMockProps wiremock,
        LogProps logs
) {
    public record WireMockProps(
            int minPort,
            int maxPort,
            List<Integer> reservedPorts
    ) {}

    public record LogProps(
            String dir,
            int maxCachePerProject,
            int maxBodyPreviewBytes
    ) {}
}
