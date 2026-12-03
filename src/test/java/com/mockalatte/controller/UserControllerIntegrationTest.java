package com.mockalatte.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mockalatte.dto.request.AssignRoleRequest;
import com.mockalatte.dto.request.CreateUserRequest;
import com.mockalatte.dto.request.UpdateUserRequest;
import com.mockalatte.entity.Project;
import com.mockalatte.entity.User;
import com.mockalatte.entity.UserProjectAccess;
import com.mockalatte.entity.UserRole;
import com.mockalatte.repository.ProjectRepository;
import com.mockalatte.repository.UserProjectAccessRepository;
import com.mockalatte.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class UserControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ProjectRepository projectRepository;

    @Autowired
    private UserProjectAccessRepository accessRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private User adminUser;
    private User devUser;
    private Project productProject;
    private Project financeProject;

    @BeforeEach
    void setUp() {
        accessRepository.deleteAllInBatch();
        userRepository.deleteAllInBatch();
        projectRepository.deleteAllInBatch();

        productProject = new Project();
        productProject.setName("product");
        productProject.setPort(9001);
        productProject.setEnabled(true);
        productProject = projectRepository.save(productProject);

        financeProject = new Project();
        financeProject.setName("finance");
        financeProject.setPort(9002);
        financeProject.setEnabled(true);
        financeProject = projectRepository.save(financeProject);

        adminUser = new User();
        adminUser.setUsername("admin");
        adminUser.setPasswordHash(passwordEncoder.encode("admin123"));
        adminUser.setRole(UserRole.ADMIN);
        adminUser.setEnabled(true);
        adminUser = userRepository.save(adminUser);

        devUser = new User();
        devUser.setUsername("singgih");
        devUser.setPasswordHash(passwordEncoder.encode("dev123"));
        devUser.setRole(UserRole.DEVELOPER);
        devUser.setEnabled(true);
        devUser = userRepository.save(devUser);

        accessRepository.save(new UserProjectAccess(devUser.getId(), productProject.getId()));
    }

    @Test
    void getProfile_requiresAuth_andReturnsCurrentUserWithAssignedProjects() throws Exception {
        mockMvc.perform(get("/api/users/profile"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/users/profile")
                        .with(user("singgih").roles("DEVELOPER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value(200))
                .andExpect(jsonPath("$.error").doesNotExist())
                .andExpect(jsonPath("$.data.username").value("singgih"))
                .andExpect(jsonPath("$.data.role").value("DEVELOPER"))
                .andExpect(jsonPath("$.data.projectIds", hasSize(1)))
                .andExpect(jsonPath("$.data.projectIds[0]").value(productProject.getId().toString()));
    }

    @Test
    void listAndGetUsers_forbiddenForDeveloper_allowedForAdmin() throws Exception {
        mockMvc.perform(get("/api/users")
                        .with(user("singgih").roles("DEVELOPER")))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/users")
                        .with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value(200))
                .andExpect(jsonPath("$.data", hasSize(2)));

        mockMvc.perform(get("/api/users/{id}", devUser.getId())
                        .with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value(200))
                .andExpect(jsonPath("$.data.username").value("singgih"))
                .andExpect(jsonPath("$.data.projectIds[0]").value(productProject.getId().toString()));
    }

    @Test
    void createUser_persistsHashedPasswordAndProjectAccess_andRejectsDuplicate() throws Exception {
        CreateUserRequest req = new CreateUserRequest(
                "tono",
                "secret123",
                UserRole.DEVELOPER,
                true,
                List.of(productProject.getId(), financeProject.getId())
        );

        mockMvc.perform(post("/api/users")
                        .with(user("admin").roles("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value(201))
                .andExpect(jsonPath("$.error").doesNotExist())
                .andExpect(jsonPath("$.data.username").value("tono"))
                .andExpect(jsonPath("$.data.role").value("DEVELOPER"))
                .andExpect(jsonPath("$.data.passwordHash").doesNotExist())
                .andExpect(jsonPath("$.data.projectIds", containsInAnyOrder(
                        productProject.getId().toString(),
                        financeProject.getId().toString()
                )));

        User saved = userRepository.findByUsernameIgnoreCase("tono").orElseThrow();
        assertThat(passwordEncoder.matches("secret123", saved.getPasswordHash())).isTrue();

        mockMvc.perform(post("/api/users")
                        .with(user("admin").roles("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.data").doesNotExist())
                .andExpect(jsonPath("$.error").isNotEmpty());
    }

    @Test
    void updateUser_updatesAccessAndKeepsPasswordWhenBlank_andProtectsAdmin() throws Exception {
        String originalHash = devUser.getPasswordHash();
        UpdateUserRequest req = new UpdateUserRequest(
                "singgih",
                "",
                UserRole.DEVELOPER,
                true,
                List.of(financeProject.getId())
        );

        mockMvc.perform(put("/api/users/{id}", devUser.getId())
                        .with(user("admin").roles("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value(200))
                .andExpect(jsonPath("$.data.projectIds", hasSize(1)))
                .andExpect(jsonPath("$.data.projectIds[0]").value(financeProject.getId().toString()));

        User updated = userRepository.findById(devUser.getId()).orElseThrow();
        assertThat(updated.getPasswordHash()).isEqualTo(originalHash);

        UpdateUserRequest invalidAdminReq = new UpdateUserRequest(
                "admin",
                "",
                UserRole.DEVELOPER,
                false,
                List.of()
        );
        mockMvc.perform(put("/api/users/{id}", adminUser.getId())
                        .with(user("admin").roles("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidAdminReq)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").isNotEmpty());
    }

    @Test
    void assignRole_updatesRoleForAdminOnly_andClearsProjectAccessForAdminRole() throws Exception {
        AssignRoleRequest req = new AssignRoleRequest(devUser.getId(), UserRole.ADMIN);

        mockMvc.perform(post("/api/users/assign-role")
                        .with(user("singgih").roles("DEVELOPER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/users/assign-role")
                        .with(user("admin").roles("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value(200))
                .andExpect(jsonPath("$.data.role").value("ADMIN"))
                .andExpect(jsonPath("$.data.projectIds", hasSize(0)));

        assertThat(accessRepository.findByIdUserId(devUser.getId())).isEmpty();
    }

    @Test
    void deleteUser_deletesDeveloperAndAccess_butProtectsAdminAndSelf() throws Exception {
        mockMvc.perform(delete("/api/users/{id}", devUser.getId())
                        .with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value(200))
                .andExpect(jsonPath("$.data").doesNotExist())
                .andExpect(jsonPath("$.error").doesNotExist());

        assertThat(userRepository.findById(devUser.getId())).isEmpty();
        assertThat(accessRepository.findByIdUserId(devUser.getId())).isEmpty();

        mockMvc.perform(delete("/api/users/{id}", adminUser.getId())
                        .with(user("admin").roles("ADMIN")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").isNotEmpty());
    }
}
