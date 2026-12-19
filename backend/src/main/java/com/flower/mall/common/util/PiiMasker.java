package com.flower.mall.common.util;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.fasterxml.jackson.databind.node.TextNode;

import java.util.Iterator;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class PiiMasker {

    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final Pattern QUOTED_FIELD = Pattern.compile(
            "(\"[A-Za-z0-9_\\-]+\"\\s*:\\s*\")((?:\\\\.|[^\"\\\\])*)(\")");
    private static final Pattern FIELD_NAME = Pattern.compile("\"([A-Za-z0-9_\\-]+)\"");
    private static final Pattern EMAIL_PATTERN = Pattern.compile(
            "(?i)[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}");
    private static final Pattern PHONE_PATTERN = Pattern.compile(
            "(?<!\\d)1[3-9]\\d(?:[\\s-]?\\d{4}){2}(?!\\d)");
    private static final String SECRET_MASK = "******";

    private PiiMasker() {
    }

    private enum Kind {
        NONE,
        SECRET,
        PHONE,
        EMAIL,
        NAME,
        ADDRESS,
        FREEFORM,
        COORDINATE
    }

    public static String maskLogParams(String value) {
        return maskStructured(value);
    }

    public static String maskStructured(String value) {
        if (value == null || value.isBlank()) {
            return value;
        }
        try {
            JsonNode root = MAPPER.readTree(value);
            JsonNode masked = maskNode(null, root);
            return MAPPER.writeValueAsString(masked);
        } catch (Exception ignored) {
            return maskKeyedText(value);
        }
    }

    public static String maskText(String value) {
        if (value == null || value.isBlank()) {
            return value;
        }
        Matcher email = EMAIL_PATTERN.matcher(value);
        StringBuilder withEmails = new StringBuilder();
        while (email.find()) {
            email.appendReplacement(withEmails, Matcher.quoteReplacement(maskEmail(email.group())));
        }
        email.appendTail(withEmails);

        Matcher phone = PHONE_PATTERN.matcher(withEmails);
        StringBuilder withPhones = new StringBuilder();
        while (phone.find()) {
            phone.appendReplacement(withPhones, Matcher.quoteReplacement(maskPhone(phone.group())));
        }
        phone.appendTail(withPhones);
        return withPhones.toString();
    }

    public static String maskPhone(String phone) {
        if (phone == null || phone.isBlank()) {
            return phone;
        }
        String digits = phone.trim().replaceAll("\\D", "");
        if (digits.length() >= 7) {
            return digits.substring(0, 3) + "****" + digits.substring(digits.length() - 4);
        }
        if (digits.length() >= 3) {
            return digits.substring(0, 1) + "***";
        }
        return "****";
    }

    public static String maskEmail(String email) {
        if (email == null || email.isBlank()) {
            return email;
        }
        String value = email.trim();
        int at = value.indexOf('@');
        if (at <= 0) {
            return SECRET_MASK;
        }
        return value.substring(0, 1) + "***" + value.substring(at);
    }

    public static String maskName(String name) {
        if (name == null || name.isBlank()) {
            return name;
        }
        String value = name.trim();
        int length = value.codePointCount(0, value.length());
        if (length <= 1) {
            return "*";
        }
        int firstEnd = value.offsetByCodePoints(0, 1);
        return value.substring(0, firstEnd) + "*".repeat(length - 1);
    }

    public static String maskAddress(String address) {
        if (address == null || address.isBlank()) {
            return address;
        }
        String value = address.trim();
        int length = value.codePointCount(0, value.length());
        if (length <= 3) {
            return "*".repeat(Math.max(length, 2));
        }
        int visibleEnd = value.offsetByCodePoints(0, 3);
        return value.substring(0, visibleEnd) + "****";
    }

    public static String maskFreeText(String value) {
        if (value == null || value.isBlank()) {
            return value;
        }
        return SECRET_MASK;
    }

    public static String maskToken(String token) {
        if (token == null || token.isBlank()) {
            return token;
        }
        return SECRET_MASK;
    }

    public static Object maskColumnValue(String column, Object value) {
        if (!(value instanceof String text) || text.isBlank()) {
            return value;
        }
        String normalized = normalizeColumn(column);
        return switch (normalized) {
            case "requestparams" -> maskStructured(text);
            case "errormessage", "error", "fallbackreason" -> maskText(text);
            case "sessionid", "sessionkey", "token" -> maskToken(text);
            default -> value;
        };
    }

    private static JsonNode maskNode(String key, JsonNode node) {
        if (node == null || node.isNull()) {
            return node;
        }
        if (node.isObject()) {
            ObjectNode copy = MAPPER.createObjectNode();
            Iterator<Map.Entry<String, JsonNode>> fields = node.fields();
            while (fields.hasNext()) {
                Map.Entry<String, JsonNode> field = fields.next();
                Kind kind = kindOf(field.getKey());
                JsonNode child = field.getValue();
                if (kind != Kind.NONE && (child == null || child.isNull() || child.isValueNode())) {
                    copy.set(field.getKey(), maskValue(kind, child));
                } else {
                    copy.set(field.getKey(), maskNode(field.getKey(), child));
                }
            }
            return copy;
        }
        if (node.isArray()) {
            ArrayNode copy = MAPPER.createArrayNode();
            for (JsonNode item : node) {
                copy.add(maskNode(key, item));
            }
            return copy;
        }
        Kind kind = kindOf(key);
        if (node.isTextual()) {
            return TextNode.valueOf(kind == Kind.NONE
                    ? maskText(node.textValue())
                    : maskByKind(kind, node.textValue()));
        }
        if (kind == Kind.NONE || node.isNull()) {
            return node;
        }
        return maskValue(kind, node);
    }

    private static JsonNode maskValue(Kind kind, JsonNode value) {
        if (value == null || value.isNull()) {
            return value;
        }
        if (kind == Kind.COORDINATE) {
            return TextNode.valueOf("***");
        }
        if (value.isTextual()) {
            return TextNode.valueOf(maskByKind(kind, value.textValue()));
        }
        if (value.isValueNode()) {
            return TextNode.valueOf(maskByKind(kind, value.asText()));
        }
        return TextNode.valueOf(SECRET_MASK);
    }

    private static String maskByKind(Kind kind, String value) {
        if (value == null || value.isBlank()) {
            return value;
        }
        return switch (kind) {
            case SECRET, FREEFORM -> SECRET_MASK;
            case PHONE -> maskPhone(value);
            case EMAIL -> maskEmail(value);
            case NAME -> maskName(value);
            case ADDRESS -> maskAddress(value);
            case COORDINATE -> "***";
            case NONE -> value;
        };
    }

    private static String maskKeyedText(String value) {
        Matcher matcher = QUOTED_FIELD.matcher(value);
        StringBuffer buffer = new StringBuffer();
        while (matcher.find()) {
            Matcher nameMatcher = FIELD_NAME.matcher(matcher.group(1));
            String key = nameMatcher.find() ? nameMatcher.group(1) : "";
            Kind kind = kindOf(key);
            String replacement = kind == Kind.NONE
                    ? matcher.group()
                    : matcher.group(1) + maskByKind(kind, matcher.group(2)) + matcher.group(3);
            matcher.appendReplacement(buffer, Matcher.quoteReplacement(replacement));
        }
        matcher.appendTail(buffer);
        return maskText(buffer.toString());
    }

    private static Kind kindOf(String key) {
        if (key == null) {
            return Kind.NONE;
        }
        String normalized = normalizeColumn(key);
        if (normalized.isEmpty()) {
            return Kind.NONE;
        }
        if (normalized.equals("password")
                || normalized.equals("oldpassword")
                || normalized.equals("newpassword")
                || normalized.equals("confirmpassword")
                || normalized.equals("emailcode")
                || normalized.equals("verificationcode")
                || normalized.equals("verifycode")
                || normalized.equals("token")
                || normalized.equals("accesstoken")
                || normalized.equals("refreshtoken")
                || normalized.equals("sessionid")
                || normalized.equals("sessionkey")
                || normalized.equals("authorization")
                || normalized.equals("secret")
                || normalized.equals("apikey")
                || normalized.equals("clientsecret")
                || normalized.equals("internaltoken")) {
            return Kind.SECRET;
        }
        if (normalized.endsWith("phone") || normalized.endsWith("phonenumber")
                || normalized.contains("mobile") || normalized.equals("tel")
                || normalized.equals("telephone")) {
            return Kind.PHONE;
        }
        if (normalized.equals("email") || normalized.endsWith("email")
                || normalized.endsWith("emailaddress")) {
            return Kind.EMAIL;
        }
        if (normalized.equals("receivername")
                || normalized.equals("contactname")
                || normalized.equals("buyername")
                || normalized.equals("customername")
                || normalized.equals("realname")
                || normalized.equals("recipientname")
                || normalized.equals("consigneename")) {
            return Kind.NAME;
        }
        if (normalized.equals("address")
                || normalized.endsWith("address")
                || normalized.equals("province")
                || normalized.equals("city")
                || normalized.equals("district")) {
            return Kind.ADDRESS;
        }
        if (normalized.equals("remark")
                || normalized.equals("orderremark")
                || normalized.equals("greetingcard")
                || normalized.equals("greeting")
                || normalized.equals("cardmessage")
                || normalized.equals("aftersalereason")
                || normalized.equals("cancelreason")) {
            return Kind.FREEFORM;
        }
        if (normalized.endsWith("longitude") || normalized.endsWith("latitude")) {
            return Kind.COORDINATE;
        }
        return Kind.NONE;
    }

    private static String normalizeColumn(String column) {
        return column == null ? "" : column.toLowerCase(Locale.ROOT)
                .replace("_", "")
                .replace("-", "");
    }
}
