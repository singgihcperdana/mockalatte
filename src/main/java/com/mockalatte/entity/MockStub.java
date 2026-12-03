package com.mockalatte.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.UUID;

@Entity
@Table(name = "mock_stubs")
@Getter
@Setter
@NoArgsConstructor
public class MockStub extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(length = 36, nullable = false, updatable = false)
    private UUID id;

    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "project_id", length = 36, nullable = false)
    private UUID projectId;

    @Column(length = 150, nullable = false)
    private String name;

    @Column(nullable = false)
    private Integer priority = 1;

    @Column(length = 10, nullable = false)
    private String method = "GET";

    @Column(name = "url_match_type", length = 20, nullable = false)
    private String urlMatchType = "urlPath";

    @Column(name = "url_pattern", length = 500, nullable = false)
    private String urlPattern;

    @Column(name = "status_code", nullable = false)
    private Integer statusCode = 200;

    @Column(name = "delay_ms", nullable = false)
    private Integer delayMs = 0;

    @Column(nullable = false)
    private boolean enabled = true;

    @JdbcTypeCode(SqlTypes.LONGVARCHAR)
    @Column(name = "mapping_json", nullable = false)
    private String mappingJson;
}
