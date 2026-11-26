package cz.upa.travellogbackend.controller;

import cz.upa.travellogbackend.dto.SettingsResponse;
import cz.upa.travellogbackend.dto.UserSettingDto;
import cz.upa.travellogbackend.service.UserSettingService;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

// controller pro správu uživatelských nastavení
// řeší přizpůsobení aplikace jako je jazyk nebo cestovatelské cíle a profilovou fotku
@RestController
@RequestMapping("/api/settings")
public class UserSettingController {

    private static final Logger logger = LoggerFactory.getLogger(UserSettingController.class);
    private final UserSettingService settingService;

    public UserSettingController(UserSettingService settingService) {
        this.settingService = settingService;
    }

    @GetMapping
    public SettingsResponse getSettings(Authentication auth) {
        logger.info("Retrieving settings for user: {}", auth.getName());
        return settingService.getSettings(auth.getName());
    }

    @PutMapping("/update")
    public SettingsResponse updateSettings(@Valid @RequestBody UserSettingDto dto, Authentication auth) {
        logger.info("Updating settings for user: {}", auth.getName());
        return settingService.updateSettings(auth.getName(), dto);
    }

    // nahrání (oříznuté) profilové fotky, multipart pole "file"
    @PostMapping(value = "/profile-picture", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public SettingsResponse uploadProfilePicture(@RequestParam("file") MultipartFile file, Authentication auth) {
        return settingService.setProfilePicture(auth.getName(), file);
    }

    @DeleteMapping("/profile-picture")
    public SettingsResponse removeProfilePicture(Authentication auth) {
        return settingService.removeProfilePicture(auth.getName());
    }
}
