package com.mockalatte.wiremock;

import wiremock.com.github.jknack.handlebars.Helper;
import com.github.tomakehurst.wiremock.extension.TemplateHelperProviderExtension;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;

public class MockalatteTemplateHelpersExtension implements TemplateHelperProviderExtension {

    private static final String ALPHANUMERIC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

    @Override
    public String getName() {
        return "mockalatte-template-helpers";
    }

    @Override
    public Map<String, Helper<?>> provideTemplateHelpers() {
        return Map.of(
                "randomString", randomStringHelper(),
                "randomDate", randomDateHelper(),
                "randomTime", randomTimeHelper()
        );
    }

    private Helper<Object> randomStringHelper() {
        return (context, options) -> {
            int min = Math.max(1, toInt(options.hash("min"), 5));
            int max = Math.max(min, toInt(options.hash("max"), min));
            int len = min == max ? min : ThreadLocalRandom.current().nextInt(min, max + 1);
            StringBuilder sb = new StringBuilder(len);
            ThreadLocalRandom rnd = ThreadLocalRandom.current();
            for (int i = 0; i < len; i++) {
                sb.append(ALPHANUMERIC.charAt(rnd.nextInt(ALPHANUMERIC.length())));
            }
            return sb.toString();
        };
    }

    private Helper<Object> randomDateHelper() {
        return (context, options) -> {
            String minStr = toStringOrDefault(options.hash("min"), "2026-01-01 00:00:00");
            String maxStr = toStringOrDefault(options.hash("max"), "2026-12-31 23:59:59");
            String format = toStringOrDefault(options.hash("format"), "yyyy-MM-dd HH:mm:ss");

            ZoneId zone = ZoneId.systemDefault();
            long minMillis = parseDateTimeMillis(minStr, zone, System.currentTimeMillis() - 30L * 86400_000L);
            long maxMillis = parseDateTimeMillis(maxStr, zone, System.currentTimeMillis());
            if (maxMillis < minMillis) {
                maxMillis = minMillis;
            }
            long randomMillis = minMillis == maxMillis
                    ? minMillis
                    : ThreadLocalRandom.current().nextLong(minMillis, maxMillis + 1);
            LocalDateTime dt = LocalDateTime.ofInstant(Instant.ofEpochMilli(randomMillis), zone);
            return DateTimeFormatter.ofPattern(format).format(dt);
        };
    }

    private Helper<Object> randomTimeHelper() {
        return (context, options) -> {
            String minStr = toStringOrDefault(options.hash("min"), "08:00:00");
            String maxStr = toStringOrDefault(options.hash("max"), "17:00:00");
            String format = toStringOrDefault(options.hash("format"), "HH:mm:ss");

            int minSec = parseTimeSeconds(minStr, 8 * 3600);
            int maxSec = parseTimeSeconds(maxStr, 17 * 3600);
            if (maxSec < minSec) {
                maxSec = minSec;
            }
            int randomSec = minSec == maxSec
                    ? minSec
                    : ThreadLocalRandom.current().nextInt(minSec, maxSec + 1);
            LocalTime time = LocalTime.ofSecondOfDay(randomSec % 86400);
            return DateTimeFormatter.ofPattern(format).format(time);
        };
    }

    private int toInt(Object val, int fallback) {
        if (val instanceof Number n) {
            return n.intValue();
        }
        if (val != null) {
            try {
                return Integer.parseInt(val.toString().trim());
            } catch (NumberFormatException ignored) {
                return fallback;
            }
        }
        return fallback;
    }

    private String toStringOrDefault(Object val, String fallback) {
        return val == null ? fallback : val.toString();
    }

    private long parseDateTimeMillis(String raw, ZoneId zone, long fallback) {
        String s = raw == null ? "" : raw.trim();
        if (s.isEmpty()) {
            return fallback;
        }
        try {
            return LocalDateTime.parse(s.replace(' ', 'T')).atZone(zone).toInstant().toEpochMilli();
        } catch (Exception ignored) {
            try {
                return LocalDate.parse(s).atStartOfDay(zone).toInstant().toEpochMilli();
            } catch (Exception ignored2) {
                return fallback;
            }
        }
    }

    private int parseTimeSeconds(String raw, int fallback) {
        String s = raw == null ? "" : raw.trim();
        if (s.isEmpty()) {
            return fallback;
        }
        try {
            return LocalTime.parse(s).toSecondOfDay();
        } catch (Exception ignored) {
            return fallback;
        }
    }
}
