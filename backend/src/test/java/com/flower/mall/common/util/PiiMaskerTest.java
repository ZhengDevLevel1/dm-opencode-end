package com.flower.mall.common.util;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class PiiMaskerTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void masksSensitiveJsonFieldsAndEmbeddedContacts() throws Exception {
        String raw = """
                {"username":"alice","password":"secret123","phone":"13800001234",
                "email":"alice@example.com","receiverName":"张三","receiverPhone":"13900005678",
                "receiverAddress":"上海市徐汇区衡山路88号","receiverLongitude":121.4468,
                "receiverLatitude":31.2043,"remark":"请放到前台","greetingCard":"生日快乐",
                "sessionId":"abcdef1234567890","safe":"=1+1,\\"x\\""}
                """;

        String masked = PiiMasker.maskStructured(raw);
        JsonNode node = objectMapper.readTree(masked);

        assertThat(node.path("username").asText()).isEqualTo("alice");
        assertThat(node.path("safe").asText()).isEqualTo("=1+1,\"x\"");
        assertThat(node.path("password").asText()).isEqualTo("******");
        assertThat(node.path("phone").asText()).isEqualTo("138****1234");
        assertThat(node.path("email").asText()).isEqualTo("a***@example.com");
        assertThat(node.path("receiverName").asText()).isEqualTo("张*");
        assertThat(node.path("receiverPhone").asText()).isEqualTo("139****5678");
        assertThat(node.path("receiverAddress").asText()).isEqualTo("上海市****");
        assertThat(node.path("receiverLongitude").asText()).isEqualTo("***");
        assertThat(node.path("receiverLatitude").asText()).isEqualTo("***");
        assertThat(node.path("remark").asText()).isEqualTo("******");
        assertThat(node.path("greetingCard").asText()).isEqualTo("******");
        assertThat(node.path("sessionId").asText()).isEqualTo("******");
        assertThat(masked).doesNotContain("secret123", "13800001234", "alice@example.com",
                "张三", "13900005678", "衡山路88号", "请放到前台", "生日快乐", "abcdef1234567890",
                "121.4468", "31.2043");
        assertThat(PiiMasker.maskStructured(masked)).isEqualTo(masked);
    }

    @Test
    void preservesStructuredMenuDetailWhileMaskingNestedContacts() throws Exception {
        String raw = """
                {"kind":"STAFF_MENU_CONFIG","targetUserId":2,"targetName":"员工小王",
                "summary":"关闭 1 项","content":"联系 alice@example.com 或 13912345678",
                "changes":[{"label":"履约工作台","from":"可维护","to":"关闭"}]}
                """;

        String masked = PiiMasker.maskStructured(raw);
        JsonNode node = objectMapper.readTree(masked);

        assertThat(node.path("kind").asText()).isEqualTo("STAFF_MENU_CONFIG");
        assertThat(node.path("targetUserId").asInt()).isEqualTo(2);
        assertThat(node.path("targetName").asText()).isEqualTo("员工小王");
        assertThat(node.path("summary").asText()).isEqualTo("关闭 1 项");
        assertThat(node.path("content").asText()).isEqualTo("联系 a***@example.com 或 139****5678");
        assertThat(node.path("changes").get(0).path("label").asText()).isEqualTo("履约工作台");
        assertThat(node.path("changes").get(0).path("from").asText()).isEqualTo("可维护");
        assertThat(node.path("changes").get(0).path("to").asText()).isEqualTo("关闭");
        assertThat(masked).doesNotContain("alice@example.com", "13912345678");
    }

    @Test
    void masksTruncatedOrPlainTextAndLeavesOrdinaryValuesUntouched() {
        assertThat(PiiMasker.maskStructured("=1+1,\"x\"")).isEqualTo("=1+1,\"x\"");
        assertThat(PiiMasker.maskStructured("{\"phone\":\"13800001234\",\"email\":\"bob@example.com\",\"bad\":"))
                .contains("\"phone\":\"138****1234\"", "\"email\":\"b***@example.com\"")
                .doesNotContain("13800001234", "bob@example.com");
        assertThat(PiiMasker.maskText("请拨 13800001234 或发 bob@example.com"))
                .isEqualTo("请拨 138****1234 或发 b***@example.com");
        assertThat(PiiMasker.maskText("AI 服务不可用")).isEqualTo("AI 服务不可用");
    }

    @Test
    void masksArchiveColumnsAndTokenValues() {
        assertThat(PiiMasker.maskColumnValue("request_params",
                "{\"receiverPhone\":\"13800001234\",\"receiverAddress\":\"上海市徐汇区衡山路88号\"}")
                .toString())
                .contains("138****1234", "上海市****")
                .doesNotContain("13800001234", "衡山路88号");
        assertThat(PiiMasker.maskColumnValue("error_message",
                "手机 13800001234 / 邮箱 bob@example.com").toString())
                .isEqualTo("手机 138****1234 / 邮箱 b***@example.com");
        assertThat(PiiMasker.maskColumnValue("fallback_reason", "AI 服务不可用").toString())
                .isEqualTo("AI 服务不可用");
        assertThat(PiiMasker.maskColumnValue("session_id", "session-secret"))
                .isEqualTo("******");
        assertThat(PiiMasker.maskColumnValue("username", "alice")).isEqualTo("alice");
    }
}
