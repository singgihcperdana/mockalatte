package com.mockalatte.controller;

import com.mockalatte.dto.request.AssignRoleRequest;
import com.mockalatte.dto.request.CreateUserRequest;
import com.mockalatte.dto.request.UpdateUserRequest;
import com.mockalatte.dto.response.UserResponse;
import com.mockalatte.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping("/profile")
    public UserResponse getProfile(Authentication authentication) {
        return userService.getProfile(authentication.getName());
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public List<UserResponse> listUsers() {
        return userService.listUsers();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public UserResponse getUser(@PathVariable UUID id) {
        return userService.getUser(id);
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<UserResponse> createUser(@Valid @RequestBody CreateUserRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(userService.createUser(request));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public UserResponse updateUser(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateUserRequest request,
            Authentication authentication
    ) {
        String currentUsername = authentication != null ? authentication.getName() : null;
        return userService.updateUser(id, request, currentUsername);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> deleteUser(@PathVariable UUID id, Authentication authentication) {
        String currentUsername = authentication != null ? authentication.getName() : null;
        userService.deleteUser(id, currentUsername);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/assign-role")
    @PreAuthorize("hasRole('ADMIN')")
    public UserResponse assignRole(
            @Valid @RequestBody AssignRoleRequest request,
            Authentication authentication
    ) {
        String currentUsername = authentication != null ? authentication.getName() : null;
        return userService.assignRole(request.userId(), request.role(), currentUsername);
    }
}
