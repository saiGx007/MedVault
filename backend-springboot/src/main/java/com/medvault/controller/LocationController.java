package com.medvault.controller;

import com.medvault.service.LocationService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/location")
public class LocationController {

    private final LocationService locationService;

    public LocationController(LocationService locationService) {
        this.locationService = locationService;
    }

    @GetMapping("/reverse-geocode")
    public Map<String, Object> reverseGeocode(
            @RequestParam double lat,
            @RequestParam double lng
    ) {
        return locationService.reverseGeocode(lat, lng);
    }

    @GetMapping("/geocode")
    public Map<String, Object> geocode(@RequestParam String address) {
        return locationService.geocode(address);
    }
}
