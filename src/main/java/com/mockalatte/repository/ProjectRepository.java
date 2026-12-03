package com.mockalatte.repository;

import com.mockalatte.entity.Project;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProjectRepository extends JpaRepository<Project, UUID> {

    List<Project> findAllByOrderByNameAsc();

    List<Project> findByIdInOrderByNameAsc(Collection<UUID> ids);

    List<Project> findByEnabledTrue();

    Optional<Project> findByNameIgnoreCase(String name);

    boolean existsByNameIgnoreCase(String name);

    boolean existsByNameIgnoreCaseAndIdNot(String name, UUID id);

    boolean existsByPort(Integer port);

    boolean existsByPortAndIdNot(Integer port, UUID id);
}
