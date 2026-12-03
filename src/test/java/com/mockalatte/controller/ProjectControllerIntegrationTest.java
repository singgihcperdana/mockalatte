package com.mockalatte.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mockalatte.dto.request.CreateProjectRequest;
import com.mockalatte.dto.request.UpdateProjectRequest;
import com.mockalatte.entity.Project;
import com.mockalatte.entity.User;
import com.mockalatte.entity.UserProjectAccess;
import com.mockalatte.entity.UserRole;
import com.mockalatte.repository.MockStubRepository;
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

import static org.assertj.core.api.Assertions.assertThat;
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
class ProjectControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private ProjectRepository projectRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private UserProjectAccessRepository accessRepository;

    @Autowired
    private MockStubRepository mockStubRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private Project productProject;
    private Project financeProject;

    @BeforeEach
    void setUp() {
        mockStubRepository.deleteAllInBatch();
        accessRepository.deleteAllInBatch();
        userRepository.deleteAllInBatch();
        projectRepository.deleteAllInBatch();

        productProject = new Project();
        productProject.setName("product");
        productProject.setPort(19001);
        productProject.setDescription("Product mock");
        productProject.setEnabled(true);
        productProject = projectRepository.save(productProject);

        financeProject = new Project();
        financeProject.setName("finance");
        financeProject.setPort(19002);
        financeProject.setDescription("Finance mock");
        financeProject.setEnabled(true);
        financeProject = projectRepository.save(financeProject);

        User dev = new User();
        dev.setUsername("singgih");
        dev.setPasswordHash(passwordEncoder.encode("dev123"));
        dev.setRole(UserRole.DEVELOPER);
        dev.setEnabled(true);
        dev = userRepository.save(dev);

        accessRepository.save(new UserProjectAccess(dev.getId(), productProject.getId()));
    }

    @Test
    void listAndGetProjects_scopedByRole() throws Exception {
        mockMvc.perform(get("/api/projects"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/projects")
                        .with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value(200))
                .andExpect(jsonPath("$.data", hasSize(2)));

        mockMvc.perform(get("/api/projects")
                        .with(user("singgih").roles("DEVELOPER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value(200))
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].name").value("product"));

        mockMvc.perform(get("/api/projects/{id}", financeProject.getId())
                        .with(user("singgih").roles("DEVELOPER")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.error").isNotEmpty());
    }

    @Test
    void checkPort_validatesReservedDbCollisionAndAvailability() throws Exception {
        mockMvc.perform(get("/api/projects/check-port")
                        .param("port", "8080")
                        .with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value(200))
                .andExpect(jsonPath("$.data.available").value(false));

        mockMvc.perform(get("/api/projects/check-port")
                        .param("port", "19001")
                        .with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.available").value(false));

        mockMvc.perform(get("/api/projects/check-port")
                        .param("port", "19001")
                        .param("excludeProjectId", productProject.getId().toString())
                        .with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.available").value(true));

        mockMvc.perform(get("/api/projects/check-port")
                        .param("port", "19055")
                        .with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.available").value(true));
    }

    @Test
    void createUpdateDeleteProject_adminOnlyAndPersisted() throws Exception {
        CreateProjectRequest createReq = new CreateProjectRequest("payment", 19004, "Payment mock", true);

        mockMvc.perform(post("/api/projects")
                        .with(user("singgih").roles("DEVELOPER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createReq)))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/projects")
                        .with(user("admin").roles("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value(201))
                .andExpect(jsonPath("$.error").doesNotExist())
                .andExpect(jsonPath("$.data.name").value("payment"))
                .andExpect(jsonPath("$.data.port").value(19004));

        Project created = projectRepository.findByNameIgnoreCase("payment").orElseThrow();

        UpdateProjectRequest updateReq = new UpdateProjectRequest("payment-v2", 19005, "Updated", false);
        mockMvc.perform(put("/api/projects/{id}", created.getId())
                        .with(user("admin").roles("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value(200))
                .andExpect(jsonPath("$.data.name").value("payment-v2"))
                .andExpect(jsonPath("$.data.port").value(19005))
                .andExpect(jsonPath("$.data.enabled").value(false));

        mockMvc.perform(delete("/api/projects/{id}", created.getId())
                        .with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value(200))
                .andExpect(jsonPath("$.data").doesNotExist())
                .andExpect(jsonPath("$.error").doesNotExist());

        assertThat(projectRepository.findById(created.getId())).isEmpty();
    }
}
