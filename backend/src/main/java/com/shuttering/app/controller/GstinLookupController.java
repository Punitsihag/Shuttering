package com.shuttering.app.controller;

import com.shuttering.app.entity.AppUser;
import com.shuttering.app.entity.Party;
import com.shuttering.app.entity.Vendor;
import com.shuttering.app.exception.ApiException;
import com.shuttering.app.repository.PartyRepository;
import com.shuttering.app.repository.VendorRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;

@RestController
@RequestMapping("/api/company/gstin-lookup")
@RequiredArgsConstructor
@Slf4j
public class GstinLookupController {

    private static final Map<String, String> STATE_CODES = Map.ofEntries(
            Map.entry("01", "JAMMU AND KASHMIR"),
            Map.entry("02", "HIMACHAL PRADESH"),
            Map.entry("03", "PUNJAB"),
            Map.entry("04", "CHANDIGARH"),
            Map.entry("05", "UTTARAKHAND"),
            Map.entry("06", "HARYANA"),
            Map.entry("07", "DELHI"),
            Map.entry("08", "RAJASTHAN"),
            Map.entry("09", "UTTAR PRADESH"),
            Map.entry("10", "BIHAR"),
            Map.entry("11", "SIKKIM"),
            Map.entry("12", "ARUNACHAL PRADESH"),
            Map.entry("13", "NAGALAND"),
            Map.entry("14", "MANIPUR"),
            Map.entry("15", "MIZORAM"),
            Map.entry("16", "TRIPURA"),
            Map.entry("17", "MEGHALAYA"),
            Map.entry("18", "ASSAM"),
            Map.entry("19", "WEST BENGAL"),
            Map.entry("20", "JHARKHAND"),
            Map.entry("21", "ODISHA"),
            Map.entry("22", "CHHATTISGARH"),
            Map.entry("23", "MADHYA PRADESH"),
            Map.entry("24", "GUJARAT"),
            Map.entry("26", "DADRA AND NAGAR HAVELI AND DAMAN AND DIU"),
            Map.entry("27", "MAHARASHTRA"),
            Map.entry("29", "KARNATAKA"),
            Map.entry("30", "GOA"),
            Map.entry("31", "LAKSHADWEEP"),
            Map.entry("32", "KERALA"),
            Map.entry("33", "TAMIL NADU"),
            Map.entry("34", "PUDUCHERRY"),
            Map.entry("35", "ANDAMAN AND NICOBAR ISLANDS"),
            Map.entry("36", "TELANGANA"),
            Map.entry("37", "ANDHRA PRADESH"),
            Map.entry("38", "LADAKH")
    );

    private static final HttpClient HTTP = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .build();

    private final PartyRepository partyRepository;
    private final VendorRepository vendorRepository;
    private final ObjectMapper objectMapper;

    @Value("${app.gst.api-key:${GST_API_KEY:}}")
    private String gstApiKey;

    @Value("${app.gst.api-provider:${GST_API_PROVIDER:GSTINCHECK}}")
    private String gstApiProvider;

    @Value("${app.gst.api-url:${GST_API_URL:}}")
    private String gstApiUrl;

    public record GstinLookupResponse(
            boolean found,
            String source, // SAVED_VENDOR | SAVED_PARTY | LIVE_API | OFFLINE_DECODE
            String gstin,
            String pan,
            String stateCode,
            String stateName,
            String stateWithCode,
            String name,
            String address,
            String addressLine2,
            String place,
            String pincode,
            String phone,
            String shipName,
            String shipAddress,
            String shipAddressLine2,
            String shipPlace,
            String shipPincode,
            String shipState,
            String shipGstin,
            boolean liveLookupConfigured,
            String message
    ) {}

    @GetMapping("/{rawGstin}")
    public ResponseEntity<GstinLookupResponse> lookup(
            @AuthenticationPrincipal AppUser user,
            @PathVariable String rawGstin) {
        if (user == null || user.getCompany() == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Company workspace required.");
        }
        String gstin = rawGstin == null ? "" : rawGstin.trim().toUpperCase().replaceAll("\\s+", "");
        if (gstin.length() < 2) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please enter a valid GSTIN.");
        }

        String stateCode = gstin.substring(0, 2);
        String stateName = STATE_CODES.getOrDefault(stateCode, "");
        String stateWithCode = stateName.isEmpty() ? "" : stateName + " (" + stateCode + ")";
        String pan = gstin.length() >= 12 ? gstin.substring(2, 12) : "";
        boolean hasLiveKey = gstApiKey != null && !gstApiKey.isBlank();
        Long cid = user.getCompany().getId();

        // 1. Check saved vendors in this company
        if (gstin.length() == 15) {
            Optional<Vendor> vOpt = vendorRepository.findByCompanyIdOrderByCreatedAtDesc(cid).stream()
                    .filter(v -> v.getGstin() != null && v.getGstin().trim().equalsIgnoreCase(gstin))
                    .findFirst();
            if (vOpt.isPresent()) {
                Vendor v = vOpt.get();
                return ResponseEntity.ok(new GstinLookupResponse(
                        true,
                        "SAVED_VENDOR",
                        gstin,
                        !isBlank(v.getPan()) ? v.getPan() : pan,
                        stateCode,
                        stateName,
                        !isBlank(v.getState()) ? v.getState() : stateWithCode,
                        nvl(v.getName()),
                        nvl(v.getAddress()),
                        nvl(v.getAddressLine2()),
                        nvl(v.getPlace()),
                        nvl(v.getPincode()),
                        nvl(v.getPhone()),
                        nvl(v.getShipName()),
                        nvl(v.getShipAddress()),
                        nvl(v.getShipAddressLine2()),
                        nvl(v.getShipPlace()),
                        nvl(v.getShipPincode()),
                        nvl(v.getShipState()),
                        nvl(v.getShipGstin()),
                        hasLiveKey,
                        "Matched saved vendor \"" + v.getName() + "\". You can edit any address field manually."
                ));
            }

            // 2. Check saved parties in this company
            Optional<Party> pOpt = partyRepository.findByCompanyIdOrderByCreatedAtDesc(cid).stream()
                    .filter(p -> p.getGstin() != null && p.getGstin().trim().equalsIgnoreCase(gstin))
                    .findFirst();
            if (pOpt.isPresent()) {
                Party p = pOpt.get();
                String addr1 = !isBlank(p.getBillingAddress()) ? p.getBillingAddress() : nvl(p.getAddress());
                String city = !isBlank(p.getPlace()) ? p.getPlace() : nvl(p.getCity());
                return ResponseEntity.ok(new GstinLookupResponse(
                        true,
                        "SAVED_PARTY",
                        gstin,
                        !isBlank(p.getPan()) ? p.getPan() : pan,
                        stateCode,
                        stateName,
                        !isBlank(p.getState()) ? p.getState() : stateWithCode,
                        nvl(p.getName()),
                        addr1,
                        nvl(p.getBillingAddressLine2()),
                        city,
                        nvl(p.getPincode()),
                        nvl(p.getPhone()),
                        "", "", "", "", "", "", "",
                        hasLiveKey,
                        "Matched saved party \"" + p.getName() + "\". You can edit any address field manually."
                ));
            }

            // 3. Optional live GST Taxpayer Search API
            if (hasLiveKey) {
                try {
                    GstinLookupResponse live = fetchFromLiveApi(gstin, pan, stateCode, stateName, stateWithCode);
                    if (live != null) {
                        return ResponseEntity.ok(live);
                    }
                } catch (Exception ex) {
                    log.warn("Live GSTIN lookup failed for {}: {}", gstin, ex.getMessage());
                    return ResponseEntity.ok(new GstinLookupResponse(
                            false,
                            "OFFLINE_DECODE",
                            gstin,
                            pan,
                            stateCode,
                            stateName,
                            stateWithCode,
                            "", "", "", "", "", "",
                            "", "", "", "", "", "", "",
                            true,
                            "PAN & State auto-filled from GSTIN. Live address lookup failed — please enter address manually."
                    ));
                }
            }
        }

        // 4. Instant offline PAN + State decode fallback
        String msg = hasLiveKey
                ? "PAN & State auto-filled from GSTIN. No registered address returned — edit manually."
                : "PAN & State auto-filled from GSTIN. Set GST_API_KEY on server for live street address auto-fetch — you can edit address manually.";
        return ResponseEntity.ok(new GstinLookupResponse(
                false,
                "OFFLINE_DECODE",
                gstin,
                pan,
                stateCode,
                stateName,
                stateWithCode,
                "", "", "", "", "", "",
                "", "", "", "", "", "", "",
                hasLiveKey,
                msg
        ));
    }

    private GstinLookupResponse fetchFromLiveApi(
            String gstin, String pan, String stateCode, String stateName, String stateWithCode) throws Exception {
        String encodedGstin = URLEncoder.encode(gstin, StandardCharsets.UTF_8);
        String encodedKey = URLEncoder.encode(gstApiKey.trim(), StandardCharsets.UTF_8);
        String provider = (gstApiProvider == null ? "GSTINCHECK" : gstApiProvider.trim().toUpperCase());

        String url;
        if (!isBlank(gstApiUrl)) {
            url = gstApiUrl.trim().replace("{gstin}", encodedGstin).replace("{apiKey}", encodedKey);
        } else if ("APPYFLOW".equals(provider)) {
            url = "https://appyflow.in/api/verifyGST?gstNo=" + encodedGstin + "&key_secret=" + encodedKey;
        } else {
            url = "https://sheet.gstincheck.co.in/check/" + encodedKey + "/" + encodedGstin;
        }

        HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                .timeout(Duration.ofSeconds(6))
                .GET()
                .build();
        HttpResponse<String> response = HTTP.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() < 200 || response.statusCode() >= 300 || isBlank(response.body())) {
            return null;
        }

        JsonNode root = objectMapper.readTree(response.body());
        JsonNode data = root.has("taxpayerInfo") ? root.path("taxpayerInfo")
                : root.has("data") ? root.path("data") : root;
        if (data.isMissingNode() || data.isNull()) return null;

        String name = firstNonBlank(data.path("tradeNam").asString(""), data.path("lgnm").asString(""));
        JsonNode addr = data.path("pradr").path("addr");
        String addr1 = joinNonBlank(", ",
                addr.path("bno").asString(""),
                addr.path("flno").asString(""),
                addr.path("bnm").asString(""),
                addr.path("st").asString(""));
        String addr2 = addr.path("loc").asString("").trim();
        String place = firstNonBlank(addr.path("dst").asString(""), addr.path("city").asString(""));
        String pincode = addr.path("pncd").asString("").trim();
        String stcd = addr.path("stcd").asString("").trim();
        String finalState = !isBlank(stcd) ? stcd.toUpperCase() + (stateCode.isEmpty() ? "" : " (" + stateCode + ")") : stateWithCode;

        if (isBlank(addr1) && isBlank(addr2)) {
            String flat = data.path("pradr").path("adr").asString("").trim();
            if (!isBlank(flat)) addr1 = flat;
        }
        if (isBlank(name) && isBlank(addr1)) {
            return null;
        }

        return new GstinLookupResponse(
                true,
                "LIVE_API",
                gstin,
                pan,
                stateCode,
                stateName,
                finalState,
                name,
                addr1,
                addr2,
                place,
                pincode,
                "",
                "", "", "", "", "", "", "",
                true,
                "Fetched live GST address for " + (isBlank(name) ? gstin : name) + ". You can edit any field manually."
        );
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }

    private static String nvl(String s) {
        return s == null ? "" : s.trim();
    }

    private static String firstNonBlank(String... vals) {
        for (String v : vals) {
            if (v != null && !v.isBlank()) return v.trim();
        }
        return "";
    }

    private static String joinNonBlank(String sep, String... vals) {
        List<String> out = new ArrayList<>();
        for (String v : vals) {
            if (v != null && !v.isBlank()) out.add(v.trim());
        }
        return String.join(sep, out);
    }
}
