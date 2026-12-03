package com.mockalatte.repository;

import com.mockalatte.entity.UserProjectAccess;
import com.mockalatte.entity.UserProjectAccessId;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface UserProjectAccessRepository extends JpaRepository<UserProjectAccess, UserProjectAccessId> {

    List<UserProjectAccess> findByIdUserId(UUID userId);

    List<UserProjectAccess> findByIdProjectId(UUID projectId);

    boolean existsByIdUserIdAndIdProjectId(UUID userId, UUID projectId);

    void deleteByIdUserId(UUID userId);

    void deleteByIdProjectId(UUID projectId);
}
