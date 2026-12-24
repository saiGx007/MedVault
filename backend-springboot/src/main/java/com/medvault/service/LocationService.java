package com.medvault.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;

@Service
public class LocationService {

    private static final String GEOCODE_BASE_URL = "https://maps.googleapis.com/maps/api/geocode/json";

    private final HttpClient httpClient;
    private final ObjectMapper objectMapper;

    @Value("${google.maps.api-key:}")
    private String apiKey;

    public LocationService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
    }

    public Map<String, Object> reverseGeocode(double lat, double lng) {
        if (!Double.isFinite(lat) || !Double.isFinite(lng)
                || lat < -90.0 || lat > 90.0
                || lng < -180.0 || lng > 180.0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid latitude or longitude coordinates.");
        }
        String key = requireApiKey();
        String encodedLatLng = URLEncoder.encode(lat + "," + lng, StandardCharsets.UTF_8);
        String encodedKey = URLEncoder.encode(key, StandardCharsets.UTF_8);
        URI uri = URI.create(GEOCODE_BASE_URL + "?latlng=" + encodedLatLng + "&key=" + encodedKey);

        JsonNode payload = callGoogleGeocoding(uri);
        JsonNode results = payload.path("results");
        if (!results.isArray() || results.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No address found for these coordinates.");
        }

        JsonNode first = results.get(0);
        JsonNode components = first.path("address_components");
        String area = pickComponent(components, "sublocality_level_1", "sublocality", "neighborhood", "route");
        String city = pickComponent(components, "locality", "administrative_area_level_2");
        String state = pickComponent(components, "administrative_area_level_1");
        String pincode = pickComponent(components, "postal_code");
        String formattedAddress = first.path("formatted_address").asText("");

        List<String> labelParts = new ArrayList<>();
        if (!area.isBlank()) labelParts.add(area);
        if (!city.isBlank()) labelParts.add(city);
        String label = !labelParts.isEmpty()
                ? String.join(", ", labelParts)
                : (!city.isBlank() ? city : (!state.isBlank() ? state : (!formattedAddress.isBlank() ? formattedAddress : "Selected location")));

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("label", label);
        out.put("area", area);
        out.put("city", city);
        out.put("state", state);
        out.put("pincode", pincode);
        out.put("formattedAddress", formattedAddress.isBlank() ? label : formattedAddress);
        out.put("placeId", first.path("place_id").asText(""));
        out.put("lat", lat);
        out.put("lng", lng);
        return out;
    }

    public Map<String, Object> geocode(String rawAddress) {
        String address = rawAddress == null ? "" : rawAddress.trim();
        if (address.length() < 2 || address.length() > 200) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please provide a valid area, city, or pincode.");
        }
        String key = requireApiKey();
        String encodedAddr = URLEncoder.encode(address, StandardCharsets.UTF_8);
        String encodedKey = URLEncoder.encode(key, StandardCharsets.UTF_8);
        URI uri = URI.create(GEOCODE_BASE_URL + "?address=" + encodedAddr + "&key=" + encodedKey);

        JsonNode payload = callGoogleGeocoding(uri);
        JsonNode results = payload.path("results");
        if (!results.isArray() || results.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Could not find coordinates for that location.");
        }

        JsonNode first = results.get(0);
        JsonNode loc = first.path("geometry").path("location");
        if (!loc.path("lat").isNumber() || !loc.path("lng").isNumber()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Could not find coordinates for that location.");
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("lat", loc.path("lat").asDouble());
        out.put("lng", loc.path("lng").asDouble());
        out.put("formattedAddress", first.path("formatted_address").asText(address));
        out.put("placeId", first.path("place_id").asText(""));
        return out;
    }

    private String requireApiKey() {
        String trimmed = apiKey == null ? "" : apiKey.trim();
        if (trimmed.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Geocoding service is not configured.");
        }
        return trimmed;
    }

    private JsonNode callGoogleGeocoding(URI uri) {
        try {
            HttpRequest request = HttpRequest.newBuilder(uri)
                    .timeout(Duration.ofSeconds(10))
                    .GET()
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());

            if (response.statusCode() == 429) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "RESOURCE_EXHAUSTED");
            }
            if (response.statusCode() >= 400) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Unable to resolve location right now.");
            }

            JsonNode payload = objectMapper.readTree(response.body());
            String status = payload.path("status").asText("");
            if ("OVER_QUERY_LIMIT".equals(status) || "OVER_DAILY_LIMIT".equals(status)) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "RESOURCE_EXHAUSTED");
            }
            if ("REQUEST_DENIED".equals(status)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Location lookup request denied.");
            }
            return payload;
        } catch (ResponseStatusException rse) {
            throw rse;
        } catch (InterruptedException ie) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Location lookup interrupted.");
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Unable to resolve location right now.");
        }
    }

    private String pickComponent(JsonNode components, String... types) {
        if (!components.isArray()) return "";
        for (String targetType : types) {
            for (JsonNode comp : components) {
                JsonNode compTypes = comp.path("types");
                if (compTypes.isArray()) {
                    for (JsonNode t : compTypes) {
                        if (targetType.equals(t.asText())) {
                            String longName = comp.path("long_name").asText("");
                            if (!longName.isBlank()) return longName;
                        }
                    }
                }
            }
        }
        return "";
    }
}
