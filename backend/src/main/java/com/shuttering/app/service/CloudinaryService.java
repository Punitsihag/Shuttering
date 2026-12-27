package com.shuttering.app.service;

import com.shuttering.app.exception.ApiException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;

/**
 * Handles signed image upload and deletion against Cloudinary's REST API.
 */
@Service
@Slf4j
public class CloudinaryService {

    private static final long MAX_FILE_BYTES = 5L * 1024L * 1024L;
    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "image/png", "image/jpeg", "image/jpg", "image/webp", "image/svg+xml"
    );

    private final String cloudName;
    private final String apiKey;
    private final String apiSecret;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    public CloudinaryService(
            @Value("${app.cloudinary.cloud-name:}") String cloudName,
            @Value("${app.cloudinary.api-key:}") String apiKey,
            @Value("${app.cloudinary.api-secret:}") String apiSecret,
            ObjectMapper objectMapper) {
        this.cloudName = cloudName != null ? cloudName.trim() : "";
        this.apiKey = apiKey != null ? apiKey.trim() : "";
        this.apiSecret = apiSecret != null ? apiSecret.trim() : "";
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(15))
                .build();
    }

    public boolean isConfigured() {
        return !cloudName.isEmpty() && !apiKey.isEmpty() && !apiSecret.isEmpty();
    }

    public CloudinaryUploadResult uploadImage(MultipartFile file, String folder) {
        if (!isConfigured()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.");
        }
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please select an image file to upload.");
        }
        if (file.getSize() > MAX_FILE_BYTES) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Image size must be 5 MB or smaller.");
        }
        String contentType = file.getContentType() != null ? file.getContentType().toLowerCase() : "";
        String originalName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "logo.png";
        String lowerName = originalName.toLowerCase();
        boolean validExt = lowerName.endsWith(".png") || lowerName.endsWith(".jpg")
                || lowerName.endsWith(".jpeg") || lowerName.endsWith(".webp") || lowerName.endsWith(".svg");
        if (!ALLOWED_CONTENT_TYPES.contains(contentType) && !validExt) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Only PNG, JPG, WEBP, or SVG images are allowed.");
        }

        String targetFolder = (folder != null && !folder.isBlank()) ? folder.trim() : "skywinn/logos";
        String timestamp = String.valueOf(Instant.now().getEpochSecond());

        TreeMap<String, String> paramsToSign = new TreeMap<>();
        paramsToSign.put("folder", targetFolder);
        paramsToSign.put("timestamp", timestamp);
        String signature = generateSignature(paramsToSign);

        String boundary = "----SkywinnCloudinary" + UUID.randomUUID().toString().replace("-", "");
        byte[] body;
        try {
            body = buildMultipartBody(boundary, Map.of(
                    "api_key", apiKey,
                    "timestamp", timestamp,
                    "folder", targetFolder,
                    "signature", signature
            ), originalName, contentType.isEmpty() ? "application/octet-stream" : contentType, file.getBytes());
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Unable to read uploaded image file.");
        }

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create("https://api.cloudinary.com/v1_1/" + cloudName + "/image/upload"))
                .timeout(Duration.ofSeconds(30))
                .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                .POST(HttpRequest.BodyPublishers.ofByteArray(body))
                .build();

        try {
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            JsonNode json = objectMapper.readTree(response.body());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                String msg = json.path("error").path("message").asString("Cloudinary upload failed.");
                throw new ApiException(HttpStatus.BAD_GATEWAY, msg);
            }
            String secureUrl = json.path("secure_url").asString("");
            String publicId = json.path("public_id").asString("");
            if (secureUrl.isEmpty() || publicId.isEmpty()) {
                throw new ApiException(HttpStatus.BAD_GATEWAY, "Cloudinary did not return an image URL.");
            }
            return new CloudinaryUploadResult(secureUrl, publicId);
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("Cloudinary upload error", ex);
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Failed to upload image to Cloudinary.");
        }
    }

    public void deleteImage(String publicId) {
        if (publicId == null || publicId.isBlank() || !isConfigured()) {
            return;
        }
        String cleanPublicId = publicId.trim();
        String timestamp = String.valueOf(Instant.now().getEpochSecond());

        TreeMap<String, String> paramsToSign = new TreeMap<>();
        paramsToSign.put("public_id", cleanPublicId);
        paramsToSign.put("timestamp", timestamp);
        String signature = generateSignature(paramsToSign);

        String form = "public_id=" + urlEncode(cleanPublicId)
                + "&api_key=" + urlEncode(apiKey)
                + "&timestamp=" + urlEncode(timestamp)
                + "&signature=" + urlEncode(signature);

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create("https://api.cloudinary.com/v1_1/" + cloudName + "/image/destroy"))
                .timeout(Duration.ofSeconds(20))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(form))
                .build();

        try {
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 400) {
                log.warn("Cloudinary delete returned {} for {}: {}", response.statusCode(), cleanPublicId, response.body());
            }
        } catch (Exception ex) {
            log.warn("Cloudinary delete failed for {}: {}", cleanPublicId, ex.getMessage());
        }
    }

    private String generateSignature(TreeMap<String, String> sortedParams) {
        StringBuilder sb = new StringBuilder();
        for (Map.Entry<String, String> entry : sortedParams.entrySet()) {
            if (sb.length() > 0) sb.append('&');
            sb.append(entry.getKey()).append('=').append(entry.getValue());
        }
        sb.append(apiSecret);
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-1");
            byte[] digest = md.digest(sb.toString().getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(digest.length * 2);
            for (byte b : digest) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString();
        } catch (Exception ex) {
            throw new IllegalStateException("SHA-1 unavailable", ex);
        }
    }

    private static byte[] buildMultipartBody(
            String boundary,
            Map<String, String> fields,
            String filename,
            String contentType,
            byte[] fileBytes) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        for (Map.Entry<String, String> entry : fields.entrySet()) {
            out.write(("--" + boundary + "\r\n").getBytes(StandardCharsets.UTF_8));
            out.write(("Content-Disposition: form-data; name=\"" + entry.getKey() + "\"\r\n\r\n")
                    .getBytes(StandardCharsets.UTF_8));
            out.write((entry.getValue() + "\r\n").getBytes(StandardCharsets.UTF_8));
        }
        out.write(("--" + boundary + "\r\n").getBytes(StandardCharsets.UTF_8));
        String safeName = filename.replace("\"", "_");
        out.write(("Content-Disposition: form-data; name=\"file\"; filename=\"" + safeName + "\"\r\n")
                .getBytes(StandardCharsets.UTF_8));
        out.write(("Content-Type: " + contentType + "\r\n\r\n").getBytes(StandardCharsets.UTF_8));
        out.write(fileBytes);
        out.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
        return out.toByteArray();
    }

    private static String urlEncode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }

    public record CloudinaryUploadResult(String secureUrl, String publicId) {}
}
