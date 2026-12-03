package com.mockalatte.service;

import com.mockalatte.dto.request.CreateUserRequest;
import com.mockalatte.dto.request.UpdateUserRequest;
import com.mockalatte.dto.response.UserResponse;
import com.mockalatte.entity.User;
import com.mockalatte.entity.UserProjectAccess;
import com.mockalatte.entity.UserRole;
import com.mockalatte.repository.ProjectRepository;
import com.mockalatte.repository.UserProjectAccessRepository;
import com.mockalatte.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collections;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class UserService {

    private static final String BUILTIN_ADMIN_USERNAME = "admin";

    private final UserRepository userRepository;
    private final UserProjectAccessRepository accessRepository;
    private final ProjectRepository projectRepository;
    private final PasswordEncoder passwordEncoder;

    @Transactional(readOnly = true)
    public List<UserResponse> listUsers() {
        return userRepository.findAllByOrderByUsernameAsc().stream()
                .map(user -> UserResponse.from(user, loadProjectIds(user)))
                .toList();
    }

    @Transactional(readOnly = true)
    public UserResponse getUser(UUID id) {
        User user = findUserOrThrow(id);
        return UserResponse.from(user, loadProjectIds(user));
    }

    @Transactional(readOnly = true)
    public UserResponse getProfile(String username) {
        User user = userRepository.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + username));
        return UserResponse.from(user, loadProjectIds(user));
    }

    @Transactional
    public UserResponse assignRole(UUID userId, UserRole role, String currentUsername) {
        User user = findUserOrThrow(userId);
        boolean isBuiltinAdmin = BUILTIN_ADMIN_USERNAME.equalsIgnoreCase(user.getUsername());
        boolean isSelf = currentUsername != null && currentUsername.equalsIgnoreCase(user.getUsername());

        if ((isBuiltinAdmin || isSelf) && role != user.getRole()) {
            throw new IllegalArgumentException("Cannot change role for protected or current user.");
        }

        user.setRole(role);
        User saved = userRepository.save(user);
        List<UUID> assignedIds = syncProjectAccess(saved, loadProjectIds(saved));
        return UserResponse.from(saved, assignedIds);
    }

    @Transactional
    public UserResponse createUser(CreateUserRequest req) {
        String username = req.username().trim();
        if (userRepository.existsByUsernameIgnoreCase(username)) {
            throw new IllegalArgumentException("Username '" + username + "' is already taken.");
        }

        User user = new User();
        user.setUsername(username);
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setRole(req.role());
        user.setEnabled(req.enabled());

        User saved = userRepository.save(user);
        List<UUID> assignedIds = syncProjectAccess(saved, req.projectIds());
        return UserResponse.from(saved, assignedIds);
    }

    @Transactional
    public UserResponse updateUser(UUID id, UpdateUserRequest req, String currentUsername) {
        User user = findUserOrThrow(id);
        String newUsername = req.username().trim();

        boolean isBuiltinAdmin = BUILTIN_ADMIN_USERNAME.equalsIgnoreCase(user.getUsername());
        boolean isSelf = currentUsername != null && currentUsername.equalsIgnoreCase(user.getUsername());

        if (isBuiltinAdmin && !BUILTIN_ADMIN_USERNAME.equalsIgnoreCase(newUsername)) {
            throw new IllegalArgumentException("Built-in 'admin' username cannot be changed.");
        }
        if ((isBuiltinAdmin || isSelf) && req.role() != user.getRole()) {
            throw new IllegalArgumentException("Cannot change role for protected or current user.");
        }
        if ((isBuiltinAdmin || isSelf) && !req.enabled()) {
            throw new IllegalArgumentException("Cannot disable protected or current user.");
        }
        if (userRepository.existsByUsernameIgnoreCaseAndIdNot(newUsername, id)) {
            throw new IllegalArgumentException("Username '" + newUsername + "' is already taken.");
        }

        user.setUsername(newUsername);
        if (req.password() != null && !req.password().isBlank()) {
            if (req.password().length() < 4) {
                throw new IllegalArgumentException("Password must be at least 4 characters.");
            }
            user.setPasswordHash(passwordEncoder.encode(req.password()));
        }
        user.setRole(req.role());
        user.setEnabled(req.enabled());

        User saved = userRepository.save(user);
        List<UUID> assignedIds = syncProjectAccess(saved, req.projectIds());
        return UserResponse.from(saved, assignedIds);
    }

    @Transactional
    public void deleteUser(UUID id, String currentUsername) {
        User user = findUserOrThrow(id);
        if (BUILTIN_ADMIN_USERNAME.equalsIgnoreCase(user.getUsername())) {
            throw new IllegalArgumentException("Built-in 'admin' account cannot be deleted.");
        }
        if (currentUsername != null && currentUsername.equalsIgnoreCase(user.getUsername())) {
            throw new IllegalArgumentException("You cannot delete your own active account.");
        }

        accessRepository.deleteByIdUserId(id);
        userRepository.delete(user);
    }

    private User findUserOrThrow(UUID id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + id));
    }

    private List<UUID> loadProjectIds(User user) {
        if (user.getRole() == UserRole.ADMIN) {
            return Collections.emptyList();
        }
        return accessRepository.findByIdUserId(user.getId()).stream()
                .map(access -> access.getId().getProjectId())
                .toList();
    }

    private List<UUID> syncProjectAccess(User user, List<UUID> requestedProjectIds) {
        accessRepository.deleteByIdUserId(user.getId());
        if (user.getRole() == UserRole.ADMIN || requestedProjectIds == null || requestedProjectIds.isEmpty()) {
            return Collections.emptyList();
        }

        List<UUID> distinctIds = requestedProjectIds.stream().distinct().toList();
        List<UUID> existingIds = projectRepository.findAllById(distinctIds).stream()
                .map(project -> project.getId())
                .toList();

        List<UserProjectAccess> entries = existingIds.stream()
                .map(projectId -> new UserProjectAccess(user.getId(), projectId))
                .toList();
        accessRepository.saveAll(entries);
        return existingIds;
    }
}
