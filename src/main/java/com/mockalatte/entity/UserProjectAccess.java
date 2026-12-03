package com.mockalatte.entity;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "user_project_access")
@Getter
@Setter
@NoArgsConstructor
public class UserProjectAccess {

    @EmbeddedId
    private UserProjectAccessId id;

    @CreationTimestamp
    @Column(name = "assigned_at", nullable = false, updatable = false)
    private Instant assignedAt;

    public UserProjectAccess(UUID userId, UUID projectId) {
        this.id = new UserProjectAccessId(userId, projectId);
    }
}
