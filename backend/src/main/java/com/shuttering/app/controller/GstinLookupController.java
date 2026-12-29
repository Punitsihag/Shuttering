package com.shuttering.app.controller;

import com.shuttering.app.entity.AppUser;
import com.shuttering.app.entity.CompanySettings;
import com.shuttering.app.entity.Party;
import com.shuttering.app.entity.Vendor;
import com.shuttering.app.exception.ApiException;
import com.shuttering.app.repository.CompanySettingsRepository;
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
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/company/gstin-lookup")
@RequiredArgsConstructor
@Slf4j
public class GstinLookupController {

    private static final String GST_PORTAL_URL = "https://services.gst.gov.in/services/searchtp";
    private static final String GST_CHARSET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    private static final Pattern GSTIN_PATTERN = Pattern.compile("^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$");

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
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

    private final PartyRepository partyRepository;
    private final VendorRepository vendorRepository;
    private final CompanySettingsRepository settingsRepository;
    private final ObjectMapper objectMapper;

    @Value("${app.gst.api-key:${GST_API_KEY:}}")
    private String envGstApiKey;

    @Value("${app.gst.api-provider:${GST_API_PROVIDER:APPYFLOW}}")
    private String envGstApiProvider;

    @Value("${app.gst.api-url:${GST_API_URL:}}")
    private String envGstApiUrl;

    public record GstinLookupResponse(
            boolean found,
            boolean validFormat,
            boolean checksumValid,
            boolean wrongGstin,
            String gstStatus,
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
            String verifyPortalUrl,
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
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please enter a GSTIN number.");
        }

        String stateCode = gstin.substring(0, 2);
        String stateName = STATE_CODES.getOrDefault(stateCode, "");
        String stateWithCode = stateName.isEmpty() ? "" : stateName + " (" + stateCode + ")";
        String pan = gstin.length() >= 12 ? gstin.substring(2, 12) : "";
        Long cid = user.getCompany().getId();

        // Prefer per-company Software Settings key/provider/URL; fall back cleanly to server env vars as a unit
        CompanySettings settings = settingsRepository.findByCompanyId(cid).orElse(null);
        boolean usingCompanyKey = settings != null && !isBlank(settings.getGstApiKey());
        String apiKey = usingCompanyKey ? settings.getGstApiKey().trim() : nvl(envGstApiKey);
        String provider = usingCompanyKey
                ? (isBlank(settings.getGstApiProvider()) ? "APPYFLOW" : settings.getGstApiProvider().trim().toUpperCase())
                : (isBlank(envGstApiProvider) ? "APPYFLOW" : envGstApiProvider.trim().toUpperCase());
        String customUrl = usingCompanyKey
                ? nvl(settings.getGstApiUrl())
                : nvl(envGstApiUrl);
        boolean hasLiveKey = !isBlank(apiKey);

        boolean validFormat = GSTIN_PATTERN.matcher(gstin).matches() && !stateName.isEmpty();
        boolean checksumValid = validFormat && verifyMod36Checksum(gstin);

        boolean looksWrong = !validFormat || !checksumValid;
        String wrongReason = !validFormat
                ? (gstin.length() != 15
                    ? "Wrong GSTIN: must be 15 characters (currently " + gstin.length() + "). You can still save manually if custom/unregistered."
                    : stateName.isEmpty()
                        ? "Wrong GSTIN: state code \"" + stateCode + "\" is invalid. You can still save manually."
                        : "Wrong GSTIN format. Verify against the GST portal or save manually if unregistered.")
                : (!checksumValid
                    ? "Wrong GSTIN: check digit does not match (possible typo). Verify on GST portal or keep manually."
                    : "");

        // 1. Check saved vendors in this company
        if (gstin.length() == 15) {
            Optional<Vendor> vOpt = vendorRepository.findByCompanyIdOrderByCreatedAtDesc(cid).stream()
                    .filter(v -> v.getGstin() != null && v.getGstin().trim().equalsIgnoreCase(gstin))
                    .findFirst();
            if (vOpt.isPresent()) {
                Vendor v = vOpt.get();
                return ResponseEntity.ok(new GstinLookupResponse(
                        true, validFormat, checksumValid, looksWrong,
                        looksWrong ? "INVALID_CHECKSUM" : "SAVED",
                        "SAVED_VENDOR", gstin,
                        !isBlank(v.getPan()) ? v.getPan() : pan,
                        stateCode, stateName,
                        !isBlank(v.getState()) ? v.getState() : stateWithCode,
                        nvl(v.getName()), nvl(v.getAddress()), nvl(v.getAddressLine2()),
                        nvl(v.getPlace()), nvl(v.getPincode()), nvl(v.getPhone()),
                        nvl(v.getShipName()), nvl(v.getShipAddress()), nvl(v.getShipAddressLine2()),
                        nvl(v.getShipPlace()), nvl(v.getShipPincode()), nvl(v.getShipState()), nvl(v.getShipGstin()),
                        hasLiveKey, GST_PORTAL_URL,
                        looksWrong
                                ? "Matched saved vendor \"" + v.getName() + "\", but " + wrongReason
                                : "Matched saved vendor \"" + v.getName() + "\". You can edit any field manually."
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
                        true, validFormat, checksumValid, looksWrong,
                        looksWrong ? "INVALID_CHECKSUM" : "SAVED",
                        "SAVED_PARTY", gstin,
                        !isBlank(p.getPan()) ? p.getPan() : pan,
                        stateCode, stateName,
                        !isBlank(p.getState()) ? p.getState() : stateWithCode,
                        nvl(p.getName()), addr1, nvl(p.getBillingAddressLine2()),
                        city, nvl(p.getPincode()), nvl(p.getPhone()),
                        "", "", "", "", "", "", "",
                        hasLiveKey, GST_PORTAL_URL,
                        looksWrong
                                ? "Matched saved party \"" + p.getName() + "\", but " + wrongReason
                                : "Matched saved party \"" + p.getName() + "\". You can edit any field manually."
                ));
            }

            // 3. Optional live GST Taxpayer Search API
            if (hasLiveKey) {
                try {
                    GstinLookupResponse live = fetchFromLiveApi(
                            gstin, pan, stateCode, stateName, stateWithCode,
                            validFormat, checksumValid, apiKey, provider, customUrl
                    );
                    if (live != null) {
                        return ResponseEntity.ok(live);
                    }
                    return ResponseEntity.ok(new GstinLookupResponse(
                            false, validFormat, checksumValid, true, "NOT_FOUND", "LIVE_API",
                            gstin, pan, stateCode, stateName, stateWithCode,
                            "", "", "", "", "", "", "", "", "", "", "", "", "",
                            true, GST_PORTAL_URL,
                            "Wrong or unregistered GSTIN: not found on GST database. Verify on GST portal or save manually if unregistered."
                    ));
                } catch (Exception ex) {
                    log.warn("Live GSTIN lookup failed for {} (provider={}): {}", gstin, provider, ex.getMessage());
                    String errHint = ex.getMessage() != null && ex.getMessage().startsWith("GST API:")
                            ? ex.getMessage().substring(8).trim()
                            : "Live GST lookup could not connect — check your API key in Software Settings or edit manually.";
                    return ResponseEntity.ok(new GstinLookupResponse(
                            false, validFormat, checksumValid, looksWrong,
                            looksWrong ? (!validFormat ? "INVALID_FORMAT" : "INVALID_CHECKSUM") : "UNVERIFIED",
                            "OFFLINE_DECODE", gstin, pan, stateCode, stateName, stateWithCode,
                            "", "", "", "", "", "", "", "", "", "", "", "", "",
                            true, GST_PORTAL_URL,
                            looksWrong ? wrongReason : "PAN & State auto-filled. " + errHint
                    ));
                }
            }
        }

        // 4. Instant offline validation + PAN/State decode
        String status = !validFormat ? "INVALID_FORMAT" : (!checksumValid ? "INVALID_CHECKSUM" : "UNVERIFIED");
        String msg = looksWrong
                ? wrongReason
                : "Valid GSTIN format — PAN & State auto-filled. Paste your free GST API key once in Software Settings to auto-fill Name, Address & Active status.";
        return ResponseEntity.ok(new GstinLookupResponse(
                false, validFormat, checksumValid, looksWrong, status, "OFFLINE_DECODE",
                gstin, pan, stateCode, stateName, stateWithCode,
                "", "", "", "", "", "", "", "", "", "", "", "", "",
                hasLiveKey, GST_PORTAL_URL, msg
        ));
    }

    private GstinLookupResponse fetchFromLiveApi(
            String gstin, String pan, String stateCode, String stateName, String stateWithCode,
            boolean validFormat, boolean checksumValid, String apiKey, String provider, String customUrl) throws Exception {
        String encodedGstin = URLEncoder.encode(gstin, StandardCharsets.UTF_8);
        String encodedKey = URLEncoder.encode(apiKey, StandardCharsets.UTF_8);

        HttpRequest.Builder reqBuilder;
        if (!isBlank(customUrl) || "CUSTOM".equals(provider)) {
            if (isBlank(customUrl)) throw new IllegalStateException("Custom GST API URL is empty.");
            String url = customUrl.replace("{gstin}", encodedGstin).replace("{apiKey}", encodedKey);
            reqBuilder = HttpRequest.newBuilder(URI.create(url));
        } else if ("GSTINAPI".equals(provider)) {
            reqBuilder = HttpRequest.newBuilder(URI.create("https://www.gstinapi.in/v1/gstin/" + encodedGstin))
                    .header("x-api-key", apiKey);
        } else if ("GSTINCHECK".equals(provider)) {
            reqBuilder = HttpRequest.newBuilder(URI.create("https://sheet.gstincheck.co.in/check/" + encodedKey + "/" + encodedGstin));
        } else {
            // APPYFLOW (default)
            reqBuilder = HttpRequest.newBuilder(URI.create("https://appyflow.in/api/verifyGST?gstNo=" + encodedGstin + "&key_secret=" + encodedKey));
        }

        HttpRequest request = reqBuilder
                .timeout(Duration.ofSeconds(6))
                .GET()
                .build();
        HttpResponse<String> response = HTTP.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() == 404) {
            return null;
        }
        if (response.statusCode() == 401 || response.statusCode() == 403) {
            throw new IllegalStateException("GST API: Invalid API key — please check the key saved in Software Settings.");
        }
        if (response.statusCode() == 402) {
            throw new IllegalStateException("GST API: Free quota/credits exhausted on your API provider account.");
        }
        if (response.statusCode() == 429) {
            throw new IllegalStateException("GST API: Rate limit reached — wait a moment and click Fetch again.");
        }
        if (response.statusCode() < 200 || response.statusCode() >= 300 || isBlank(response.body())) {
            throw new IllegalStateException("HTTP " + response.statusCode());
        }

        JsonNode root = objectMapper.readTree(response.body());
        if (root.has("flag") && !root.path("flag").asBoolean(true)) return null;
        if (root.has("error") && root.path("error").asBoolean(false)) return null;

        JsonNode data = root.has("taxpayerInfo") ? root.path("taxpayerInfo")
                : root.has("data") ? root.path("data") : root;
        if (data.isMissingNode() || data.isNull()) return null;

        String name = firstNonBlank(
                data.path("tradeNam").asString(""),
                data.path("trade_name").asString(""),
                data.path("lgnm").asString(""),
                data.path("legal_name").asString("")
        );
        String sts = firstNonBlank(
                data.path("sts").asString(""),
                data.path("status").asString(""),
                "Active"
        );
        boolean isActive = sts.equalsIgnoreCase("Active");

        // Support nested pradr.addr (AppyFlow/GSTINCheck), address_details (gstinapi.in), AND flat address string
        JsonNode addr = data.path("pradr").path("addr");
        if (addr.isMissingNode() || addr.isNull()) {
            addr = data.path("principal_place").path("addr");
        }
        if (addr.isMissingNode() || addr.isNull()) {
            addr = data.path("address_details");
        }
        if (addr.isMissingNode() || addr.isNull()) {
            addr = data.path("address");
        }
        String addr1 = "";
        String addr2 = "";
        String place = "";
        String pincode = "";
        String stcd = "";
        if (addr.isObject()) {
            addr1 = joinNonBlank(", ",
                    addr.path("bno").asString(""),
                    addr.path("building_number").asString(""),
                    addr.path("flno").asString(""),
                    addr.path("floor").asString(""),
                    addr.path("bnm").asString(""),
                    addr.path("building_name").asString(""),
                    addr.path("st").asString(""),
                    addr.path("street").asString(""));
            addr2 = firstNonBlank(addr.path("loc").asString(""), addr.path("locality").asString(""), addr.path("landmark").asString(""));
            place = firstNonBlank(addr.path("dst").asString(""), addr.path("district").asString(""), addr.path("city").asString(""));
            pincode = firstNonBlank(addr.path("pncd").asString(""), addr.path("pincode").asString(""));
            stcd = firstNonBlank(addr.path("stcd").asString(""), addr.path("state").asString(""));
        } else if (addr.isString()) {
            addr1 = addr.asString("").trim();
        }
        if (isBlank(addr1) && data.path("address").isString()) {
            addr1 = data.path("address").asString("").trim();
        }
        if (isBlank(pincode)) {
            pincode = firstNonBlank(data.path("pincode").asString(""), data.path("pncd").asString(""));
        }
        if (isBlank(place)) {
            place = firstNonBlank(data.path("city").asString(""), data.path("district").asString(""), data.path("dst").asString(""));
        }
        if (isBlank(stcd)) {
            stcd = firstNonBlank(data.path("state").asString(""), data.path("stcd").asString(""));
        }
        if (isBlank(addr1) && isBlank(addr2)) {
            String flat = firstNonBlank(
                    data.path("pradr").path("adr").asString(""),
                    data.path("principal_place").asString(""),
                    data.path("full_address").asString("")
            );
            if (!isBlank(flat)) addr1 = flat;
        }
        String finalState = !isBlank(stcd) ? stcd.toUpperCase() + (stateCode.isEmpty() ? "" : " (" + stateCode + ")") : stateWithCode;
        if (isBlank(name) && isBlank(addr1)) return null;

        String msg = isActive
                ? "Verified Active on GST database: " + (isBlank(name) ? gstin : name) + ". All fields remain editable."
                : "Warning: GSTIN status is \"" + sts + "\" on GST database (" + (isBlank(name) ? gstin : name) + "). You can still edit/save manually.";

        return new GstinLookupResponse(
                true, validFormat, checksumValid, !isActive, sts.toUpperCase(),
                "LIVE_API", gstin, pan, stateCode, stateName, finalState,
                name, addr1, addr2, place, pincode, "",
                "", "", "", "", "", "", "",
                true, GST_PORTAL_URL, msg
        );
    }

    private static boolean verifyMod36Checksum(String gstin) {
        if (gstin == null || gstin.length() != 15) return false;
        int sum = 0;
        for (int i = 0; i < 14; i++) {
            int val = GST_CHARSET.indexOf(gstin.charAt(i));
            if (val < 0) return false;
            int factor = (i % 2 == 0) ? 1 : 2;
            int product = val * factor;
            sum += (product / 36) + (product % 36);
        }
        int checkVal = (36 - (sum % 36)) % 36;
        return GST_CHARSET.charAt(checkVal) == gstin.charAt(14);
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
