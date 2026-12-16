package com.shuttering.app.security;

import com.shuttering.app.entity.AppUser;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;

@Service
public class JwtService {

    private static final String HEADER_JSON = "{\"alg\":\"HS256\",\"typ\":\"JWT\"}";
    private final byte[] secretBytes;
    private final long expirationMs;

    public JwtService(
            @Value("${app.jwt.secret:}") String secret,
            @Value("${app.jwt.expiration-ms:86400000}") long expirationMs) {
        if (secret == null || secret.isBlank() || secret.length() < 32) {
            throw new IllegalStateException(
                    "JWT_SECRET environment variable must be set and at least 32 characters long.");
        }
        this.secretBytes = secret.getBytes(StandardCharsets.UTF_8);
        this.expirationMs = expirationMs;
    }

    public String generateToken(AppUser user) {
        long nowSec = Instant.now().getEpochSecond();
        long expSec = nowSec + (expirationMs / 1000L);
        String companyIdStr = user.getCompany() != null ? String.valueOf(user.getCompany().getId()) : "0";

        String payload = String.format(
                "{\"sub\":\"%s\",\"role\":\"%s\",\"uid\":%d,\"cid\":%s,\"iat\":%d,\"exp\":%d}",
                escapeJson(user.getEmail()),
                user.getRole().name(),
                user.getId(),
                companyIdStr,
                nowSec,
                expSec
        );

        String headerEnc = base64UrlEncode(HEADER_JSON.getBytes(StandardCharsets.UTF_8));
        String payloadEnc = base64UrlEncode(payload.getBytes(StandardCharsets.UTF_8));
        String signingInput = headerEnc + "." + payloadEnc;
        String signatureEnc = sign(signingInput);
        return signingInput + "." + signatureEnc;
    }

    public TokenClaims parseAndValidate(String token) {
        if (token == null || token.isBlank()) {
            return null;
        }
        String[] parts = token.split("\\.");
        if (parts.length != 3) {
            return null;
        }

        String signingInput = parts[0] + "." + parts[1];
        String expectedSig = sign(signingInput);
        if (!MessageDigest.isEqual(
                expectedSig.getBytes(StandardCharsets.UTF_8),
                parts[2].getBytes(StandardCharsets.UTF_8))) {
            return null;
        }

        String payloadJson = new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8);
        Map<String, String> map = parseFlatJson(payloadJson);

        String expStr = map.get("exp");
        if (expStr == null) return null;
        long exp = Long.parseLong(expStr);
        if (Instant.now().getEpochSecond() > exp) {
            return null;
        }

        String email = map.get("sub");
        String role = map.get("role");
        long uid = Long.parseLong(map.getOrDefault("uid", "0"));
        long cid = Long.parseLong(map.getOrDefault("cid", "0"));
        if (email == null || role == null) return null;

        return new TokenClaims(email, role, uid, cid == 0 ? null : cid);
    }

    private String sign(String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secretBytes, "HmacSHA256"));
            byte[] raw = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            return base64UrlEncode(raw);
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to sign JWT", ex);
        }
    }

    private static String base64UrlEncode(byte[] bytes) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static String escapeJson(String value) {
        return value.replace("\\", "\\\\").replace("\"", "\\\"");
    }

    private static Map<String, String> parseFlatJson(String json) {
        Map<String, String> map = new HashMap<>();
        String trimmed = json.trim();
        if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
            trimmed = trimmed.substring(1, trimmed.length() - 1);
        }
        for (String pair : trimmed.split(",")) {
            int idx = pair.indexOf(':');
            if (idx > 0) {
                String k = stripQuotes(pair.substring(0, idx).trim());
                String v = stripQuotes(pair.substring(idx + 1).trim());
                map.put(k, v);
            }
        }
        return map;
    }

    private static String stripQuotes(String s) {
        if (s.length() >= 2 && s.startsWith("\"") && s.endsWith("\"")) {
            return s.substring(1, s.length() - 1);
        }
        return s;
    }

    public record TokenClaims(String email, String role, Long userId, Long companyId) {}
}
