package com.asseterp.asset.integration;

import static org.hamcrest.Matchers.matchesPattern;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.asseterp.common.security.KeycloakRealmRoleConverter;
import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

@SpringBootTest(properties = {
        "eureka.client.enabled=false",
        "spring.cloud.discovery.enabled=false",
        "asseterp.documents.storage-root=./target/test-documents"
})
@AutoConfigureMockMvc
@Testcontainers
class EmployeeAndReferenceSearchIntegrationTest {

    private static final KeycloakRealmRoleConverter ROLE_CONVERTER = new KeycloakRealmRoleConverter();

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    private static RequestPostProcessor jwtFor(String subject, String... roles) {
        Jwt jwt = Jwt.withTokenValue("test-token")
                .header("alg", "RS256")
                .subject(subject)
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(3600))
                .claim("realm_access", Map.of("roles", List.of(roles)))
                .build();
        return authentication(ROLE_CONVERTER.convert(jwt));
    }

    @Test
    void listsDepartmentsCategoriesReceivingAndManagesEmployeesInPostgres() throws Exception {
        // 1. Register a department and list WITHOUT query param (regression for lower(bytea) bug)
        MvcResult deptRes = mockMvc.perform(post("/api/v1/departments")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"ERRT445","name":"Engineering Ops","description":"Core engineering"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.code").value("ERRT445"))
                .andReturn();

        Long deptId = ((Number) JsonPath.read(deptRes.getResponse().getContentAsString(), "$.data.id")).longValue();

        mockMvc.perform(get("/api/v1/departments")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .param("page", "0")
                        .param("size", "15"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].code").value("ERRT445"));

        // 2. Register an asset category and list WITHOUT query param
        mockMvc.perform(post("/api/v1/asset-categories")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"IT-DEV","name":"Developer Hardware","description":"Workstations"}
                                """))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/v1/asset-categories")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].code").value("IT-DEV"));

        // 3. List receiving records & received items without query param
        mockMvc.perform(get("/api/v1/receiving-records")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN")))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/received-items")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN")))
                .andExpect(status().isOk());

        // 4. Reject unprivileged employee creation (STORE_OFFICER cannot create employee)
        mockMvc.perform(post("/api/v1/employees")
                        .with(jwtFor("store-1", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"employeeCode":"EMP-01","fullName":"Unauthorized User"}
                                """))
                .andExpect(status().isForbidden());

        // 5. Create, list, filter, update, deactivate, and reactivate employee
        MvcResult empRes = mockMvc.perform(post("/api/v1/employees")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName":"Abdurehman Seid",
                                  "email":"abdurehmanseid856@gmail.com",
                                  "phone":"+251-900-000-001",
                                  "jobTitle":"System Administrator",
                                  "departmentId":%d,
                                  "keycloakUserId":"ec95194b-3cb6-4075-9b9f-48336c6f38a9"
                                }
                                """.formatted(deptId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.employeeCode").value(matchesPattern("EMP-\\d{4,}")))
                .andExpect(jsonPath("$.data.departmentCode").value("ERRT445"))
                .andReturn();

        Long empId = ((Number) JsonPath.read(empRes.getResponse().getContentAsString(), "$.data.id")).longValue();

        mockMvc.perform(get("/api/v1/employees")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .param("departmentId", String.valueOf(deptId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].fullName").value("Abdurehman Seid"));

        mockMvc.perform(patch("/api/v1/employees/" + empId)
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName":"Abdurehman Seid Updated",
                                  "email":"abdurehmanseid856@gmail.com",
                                  "jobTitle":"Principal Systems Admin",
                                  "departmentId":%d,
                                  "keycloakUserId":"ec95194b-3cb6-4075-9b9f-48336c6f38a9"
                                }
                                """.formatted(deptId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.jobTitle").value("Principal Systems Admin"));

        mockMvc.perform(patch("/api/v1/employees/" + empId + "/deactivation")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN")))
                .andExpect(status().isNoContent());

        mockMvc.perform(patch("/api/v1/employees/" + empId + "/activation")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.active").value(true));
    }

    @Test
    void supportsSelfServiceProfileEmployeeCodePhoneAndAvatarLifecycle() throws Exception {
        // 1. Admin provisions an employee record linked to the caller; employeeCode is system-generated
        MvcResult linkedEmpRes = mockMvc.perform(post("/api/v1/employees")
                        .with(jwtFor("admin-1", "SYSTEM_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName":"Dagne Getahun",
                                  "email":"custodian@gmail.com",
                                  "keycloakUserId":"cust-self-1"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.employeeCode").value(matchesPattern("EMP-\\d{4,}")))
                .andReturn();
        String employeeCode = JsonPath.read(linkedEmpRes.getResponse().getContentAsString(), "$.data.employeeCode");

        // 2. Self profile exposes the linked employee's generated code
        mockMvc.perform(get("/api/v1/employees/me")
                        .with(jwtFor("cust-self-1", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.keycloakUserId").value("cust-self-1"))
                .andExpect(jsonPath("$.data.hasAvatar").value(false))
                .andExpect(jsonPath("$.data.employee.employeeCode").value(employeeCode));

        // 3. Self-service profile update cannot override the system-generated employeeCode
        mockMvc.perform(patch("/api/v1/employees/me")
                        .with(jwtFor("cust-self-1", "DEPARTMENT_CUSTODIAN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName":"Dagne Getahun",
                                  "email":"custodian@gmail.com",
                                  "phone":"+251911000222",
                                  "employeeCode":"EMP-9999"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.phone").value("+251911000222"))
                .andExpect(jsonPath("$.data.employee.employeeCode").value(employeeCode));

        // 4. Another user has no linked employee record and cannot claim the generated code
        mockMvc.perform(get("/api/v1/employees/me")
                        .with(jwtFor("cust-other-2", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.keycloakUserId").value("cust-other-2"))
                .andExpect(jsonPath("$.data.employee.employeeCode").doesNotExist());

        // 5. Reject forged non-PNG upload even with image/png header
        MockMultipartFile forgedFile = new MockMultipartFile(
                "file", "bad.png", "image/png", "not-a-png-header".getBytes());
        mockMvc.perform(multipart("/api/v1/employees/me/avatar")
                        .file(forgedFile)
                        .with(jwtFor("cust-self-1", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isBadRequest());

        // 6. Accept valid PNG header upload, serve image, and remove it cleanly
        byte[] validPng = new byte[] {
                (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D
        };
        MockMultipartFile pngFile = new MockMultipartFile("file", "avatar.png", "image/png", validPng);
        mockMvc.perform(multipart("/api/v1/employees/me/avatar")
                        .file(pngFile)
                        .with(jwtFor("cust-self-1", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.hasAvatar").value(true));

        mockMvc.perform(get("/api/v1/employees/me/avatar")
                        .with(jwtFor("cust-self-1", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/png"))
                .andExpect(content().bytes(validPng));

        mockMvc.perform(delete("/api/v1/employees/me/avatar")
                        .with(jwtFor("cust-self-1", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.hasAvatar").value(false));

        // 7. Accept WebP image downloaded with a .jpg filename / image/jpeg MIME header
        byte[] webpBytes = new byte[] {
                'R', 'I', 'F', 'F', 0x10, 0x00, 0x00, 0x00, 'W', 'E', 'B', 'P', 'V', 'P', '8', ' '
        };
        MockMultipartFile disguisedWebp = new MockMultipartFile(
                "file", "downloaded-photo.jpg", "image/jpeg", webpBytes);
        mockMvc.perform(multipart("/api/v1/employees/me/avatar")
                        .file(disguisedWebp)
                        .with(jwtFor("cust-self-1", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.hasAvatar").value(true));

        mockMvc.perform(get("/api/v1/employees/me/avatar")
                        .with(jwtFor("cust-self-1", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/webp"))
                .andExpect(content().bytes(webpBytes));

        mockMvc.perform(delete("/api/v1/employees/me/avatar")
                        .with(jwtFor("cust-self-1", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.hasAvatar").value(false));

        mockMvc.perform(get("/api/v1/employees/me/avatar")
                        .with(jwtFor("cust-self-1", "DEPARTMENT_CUSTODIAN")))
                .andExpect(status().isNotFound());
    }
}

