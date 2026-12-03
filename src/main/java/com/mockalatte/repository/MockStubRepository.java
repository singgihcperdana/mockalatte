package com.mockalatte.repository;

import com.mockalatte.entity.MockStub;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface MockStubRepository extends JpaRepository<MockStub, UUID> {

    List<MockStub> findByProjectIdOrderByPriorityAscNameAsc(UUID projectId);

    List<MockStub> findByProjectIdAndEnabledTrueOrderByPriorityAsc(UUID projectId);

    Optional<MockStub> findByIdAndProjectId(UUID id, UUID projectId);

    boolean existsByProjectIdAndNameIgnoreCase(UUID projectId, String name);

    boolean existsByProjectIdAndNameIgnoreCaseAndIdNot(UUID projectId, String name, UUID id);

    long countByProjectId(UUID projectId);

    long countByProjectIdAndEnabledTrue(UUID projectId);

    void deleteByProjectId(UUID projectId);
}
