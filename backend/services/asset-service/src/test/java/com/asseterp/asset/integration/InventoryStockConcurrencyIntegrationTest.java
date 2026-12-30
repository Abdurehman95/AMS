package com.asseterp.asset.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.asseterp.asset.inventory.application.InventoryService;
import com.asseterp.asset.inventory.domain.InventoryTransactionType;
import com.asseterp.asset.inventory.persistence.InventoryItemRepository;
import com.asseterp.asset.inventory.persistence.InventoryTransactionRepository;
import com.asseterp.common.security.KeycloakRealmRoleConverter;
import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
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
class InventoryStockConcurrencyIntegrationTest {

    private static final KeycloakRealmRoleConverter ROLE_CONVERTER = new KeycloakRealmRoleConverter();

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private InventoryItemRepository itemRepository;

    @Autowired
    private InventoryTransactionRepository txRepository;

    @Autowired
    private InventoryService inventoryService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    private static RequestPostProcessor jwtFor(String subject, String... roles) {
        Jwt jwt = Jwt.withTokenValue("test-token")
                .header("alg", "RS256")
                .subject(subject)
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(3600))
                .claim("realm_access", Map.of("roles", List.of(roles)))
                .claim("preferred_username", subject)
                .build();
        return authentication(ROLE_CONVERTER.convert(jwt));
    }

    private long createInventoryItem(String name, int initialQuantity, int minimumQuantity) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/inventory-items")
                        .with(jwtFor("store-creator", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name":"%s",
                                  "itemType":"ACCESSORY",
                                  "unitOfMeasure":"UNIT",
                                  "initialQuantity":%d,
                                  "minimumQuantity":%d
                                }
                                """.formatted(name, initialQuantity, minimumQuantity)))
                .andExpect(status().isCreated())
                .andReturn();
        return ((Number) JsonPath.read(res.getResponse().getContentAsString(), "$.data.id")).longValue();
    }

    private int issueStockStatus(long itemId, String officer, int quantity, String idempotencyKey) throws Exception {
        String keyField = idempotencyKey != null ? ",\"idempotencyKey\":\"" + idempotencyKey + "\"" : "";
        return mockMvc.perform(post("/api/v1/inventory-items/" + itemId + "/transactions")
                        .with(jwtFor(officer, "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"transactionType":"ISSUE","quantity":%d,"notes":"Concurrent issue test"%s}
                                """.formatted(quantity, keyField)))
                .andReturn()
                .getResponse()
                .getStatus();
    }

    @Test
    void normalApiValidationStockDeductionBalanceHistoryAndRollback() throws Exception {
        long itemId = createInventoryItem("USB-C Hub", 10, 2);

        // Successful issue verifies previousAvailable, resultingAvailable, and negative delta
        mockMvc.perform(post("/api/v1/inventory-items/" + itemId + "/transactions")
                        .with(jwtFor("store-a", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"transactionType":"ISSUE","quantity":3,"referenceType":"DEPT_REQ","referenceId":"REQ-1","custodianSubjectId":"cust-1","notes":"Issued 3"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.quantityDelta").value(-3))
                .andExpect(jsonPath("$.data.previousAvailable").value(10))
                .andExpect(jsonPath("$.data.resultingAvailable").value(7));

        // Exceeding available stock -> 409 Conflict with structured availableQuantity and clean message
        mockMvc.perform(post("/api/v1/inventory-items/" + itemId + "/transactions")
                        .with(jwtFor("store-a", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"transactionType":"ISSUE","quantity":8,"notes":"Too many"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("INSUFFICIENT_STOCK"))
                .andExpect(jsonPath("$.detail").value("Insufficient available stock. The requested quantity cannot be issued."))
                .andExpect(jsonPath("$.availableQuantity").value(7))
                .andExpect(jsonPath("$.requestedQuantity").value(8));

        // Zero and negative quantity -> 400 Bad Request
        mockMvc.perform(post("/api/v1/inventory-items/" + itemId + "/transactions")
                        .with(jwtFor("store-a", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"transactionType":"ISSUE","quantity":0}
                                """))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/v1/inventory-items/" + itemId + "/transactions")
                        .with(jwtFor("store-a", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"transactionType":"ISSUE","quantity":-4}
                                """))
                .andExpect(status().isBadRequest());

        // Nonexistent stock item -> 404 Not Found
        mockMvc.perform(post("/api/v1/inventory-items/999999/transactions")
                        .with(jwtFor("store-a", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"transactionType":"ISSUE","quantity":1}
                                """))
                .andExpect(status().isNotFound());

        // Stock balance remains 7 and only 1 ISSUE row exists
        assertThat(itemRepository.findById(itemId).orElseThrow().getAvailableQuantity()).isEqualTo(7);
        Integer issueCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM inventory_transactions WHERE inventory_item_id = ? AND transaction_type = 'ISSUE'",
                Integer.class, itemId);
        assertThat(issueCount).isEqualTo(1);

        // Rollback test: if transaction creation fails after stock deduction (e.g. overly long reference_type > 50 chars),
        // the atomic stock deduction MUST roll back cleanly.
        assertThatThrownBy(() -> inventoryService.applyLockedTransaction(
                itemId, InventoryTransactionType.ISSUE, 2,
                "X".repeat(80), "REF-ROLLBACK", "cust-1", "force tx insert failure", "store-a"))
                .isInstanceOf(Exception.class);
        assertThat(itemRepository.findById(itemId).orElseThrow().getAvailableQuantity()).isEqualTo(7);
    }

    @Test
    void test1_competingIssueRequestsSevenAndSixAgainstTen() throws Exception {
        long itemId = createInventoryItem("HDMI Cable 2m", 10, 2);

        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            Future<Integer> officerA = pool.submit(() -> {
                ready.countDown();
                start.await();
                return issueStockStatus(itemId, "store-officer-a", 7, null);
            });
            Future<Integer> officerB = pool.submit(() -> {
                ready.countDown();
                start.await();
                return issueStockStatus(itemId, "store-officer-b", 6, null);
            });
            ready.await();
            start.countDown();

            List<Integer> statuses = List.of(officerA.get(), officerB.get());
            assertThat(statuses.stream().filter(s -> s == 201).count()).isEqualTo(1);
            assertThat(statuses.stream().filter(s -> s == 409).count()).isEqualTo(1);
        } finally {
            pool.shutdownNow();
        }

        int finalQty = itemRepository.findById(itemId).orElseThrow().getAvailableQuantity();
        assertThat(finalQty).isIn(3, 4);

        Integer issueRows = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM inventory_transactions WHERE inventory_item_id = ? AND transaction_type = 'ISSUE'",
                Integer.class, itemId);
        assertThat(issueRows).isEqualTo(1);
    }

    @Test
    void test2_multipleSmallerConcurrentRequestsNeverExceedInitialStock() throws Exception {
        long itemId = createInventoryItem("Ethernet Patch Cord", 10, 1);

        int threads = 8;
        int qtyPerRequest = 2; // 8 * 2 = 16 > 10, so strictly 5 succeed and 3 fail with 409
        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        List<Future<Integer>> futures = new ArrayList<>();
        try {
            for (int i = 0; i < threads; i++) {
                int idx = i;
                futures.add(pool.submit(() -> {
                    ready.countDown();
                    start.await();
                    return issueStockStatus(itemId, "store-multi-" + idx, qtyPerRequest, null);
                }));
            }
            ready.await();
            start.countDown();

            List<Integer> statuses = new ArrayList<>();
            for (Future<Integer> f : futures) {
                statuses.add(f.get());
            }
            assertThat(statuses.stream().filter(s -> s == 201).count()).isEqualTo(5);
            assertThat(statuses.stream().filter(s -> s == 409).count()).isEqualTo(3);
        } finally {
            pool.shutdownNow();
        }

        int finalQty = itemRepository.findById(itemId).orElseThrow().getAvailableQuantity();
        assertThat(finalQty).isEqualTo(0);

        Integer totalIssued = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(-quantity_delta), 0) FROM inventory_transactions WHERE inventory_item_id = ? AND transaction_type = 'ISSUE'",
                Integer.class, itemId);
        assertThat(totalIssued).isEqualTo(10);
    }

    @Test
    void test3_duplicateIdempotentSubmissionDeductsStockStrictlyOnce() throws Exception {
        long itemId = createInventoryItem("DisplayPort Cable", 10, 1);
        String key = "idem-issue-" + UUID.randomUUID();

        // Sequential replay via JSON body + HTTP header returns identical transaction ID and single deduction
        MvcResult first = mockMvc.perform(post("/api/v1/inventory-items/" + itemId + "/transactions")
                        .with(jwtFor("store-idem", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"transactionType":"ISSUE","quantity":4,"idempotencyKey":"%s","notes":"Initial"}
                                """.formatted(key)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.resultingAvailable").value(6))
                .andReturn();
        long firstTxId = ((Number) JsonPath.read(first.getResponse().getContentAsString(), "$.data.id")).longValue();

        mockMvc.perform(post("/api/v1/inventory-items/" + itemId + "/transactions")
                        .with(jwtFor("store-idem", "STORE_OFFICER"))
                        .header("Idempotency-Key", key)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"transactionType":"ISSUE","quantity":4,"notes":"Retry"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.id").value(firstTxId))
                .andExpect(jsonPath("$.data.resultingAvailable").value(6));

        // Reusing same key with different quantity -> 409 IDEMPOTENCY_KEY_CONFLICT
        mockMvc.perform(post("/api/v1/inventory-items/" + itemId + "/transactions")
                        .with(jwtFor("store-idem", "STORE_OFFICER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"transactionType":"ISSUE","quantity":2,"idempotencyKey":"%s"}
                                """.formatted(key)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("IDEMPOTENCY_KEY_CONFLICT"));

        // Simultaneous duplicate race on the remaining 6 units with a fresh key (qty=4)
        String raceKey = "idem-race-" + UUID.randomUUID();
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            Future<Integer> r1 = pool.submit(() -> {
                ready.countDown();
                start.await();
                return issueStockStatus(itemId, "store-idem-a", 4, raceKey);
            });
            Future<Integer> r2 = pool.submit(() -> {
                ready.countDown();
                start.await();
                return issueStockStatus(itemId, "store-idem-b", 4, raceKey);
            });
            ready.await();
            start.countDown();
            assertThat(r1.get()).isEqualTo(201);
            assertThat(r2.get()).isEqualTo(201);
        } finally {
            pool.shutdownNow();
        }

        // Total deducted: 4 (first key) + 4 (raceKey) = 8 -> remaining strictly 2, strictly 2 ISSUE rows!
        assertThat(itemRepository.findById(itemId).orElseThrow().getAvailableQuantity()).isEqualTo(2);
        Integer issueRows = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM inventory_transactions WHERE inventory_item_id = ? AND transaction_type = 'ISSUE'",
                Integer.class, itemId);
        assertThat(issueRows).isEqualTo(2);
    }

    @Test
    void test4_independentInventoryItemsSucceedConcurrently() throws Exception {
        long itemA = createInventoryItem("Wireless Keyboard", 5, 1);
        long itemB = createInventoryItem("Laptop Stand", 5, 1);

        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            Future<Integer> fA = pool.submit(() -> {
                ready.countDown();
                start.await();
                return issueStockStatus(itemA, "store-ind-a", 4, null);
            });
            Future<Integer> fB = pool.submit(() -> {
                ready.countDown();
                start.await();
                return issueStockStatus(itemB, "store-ind-b", 4, null);
            });
            ready.await();
            start.countDown();
            assertThat(fA.get()).isEqualTo(201);
            assertThat(fB.get()).isEqualTo(201);
        } finally {
            pool.shutdownNow();
        }

        assertThat(itemRepository.findById(itemA).orElseThrow().getAvailableQuantity()).isEqualTo(1);
        assertThat(itemRepository.findById(itemB).orElseThrow().getAvailableQuantity()).isEqualTo(1);
    }

    @Test
    void databaseConstraintRejectsNegativeStockBalanceDirectly() throws Exception {
        long itemId = createInventoryItem("Power Adapter", 3, 1);

        assertThatThrownBy(() -> jdbcTemplate.update(
                "UPDATE inventory_items SET available_quantity = -1 WHERE id = ?", itemId))
                .isInstanceOf(DataIntegrityViolationException.class);

        assertThat(itemRepository.findById(itemId).orElseThrow().getAvailableQuantity()).isEqualTo(3);
    }
}

