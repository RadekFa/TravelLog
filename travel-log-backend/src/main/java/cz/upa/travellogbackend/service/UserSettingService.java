package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.SettingsResponse;
import cz.upa.travellogbackend.dto.UserSettingDto;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.model.UserSetting;
import cz.upa.travellogbackend.repository.CountryRepository;
import cz.upa.travellogbackend.repository.UserRepository;
import cz.upa.travellogbackend.repository.UserSettingRepository;
import cz.upa.travellogbackend.storage.FileStorageService;
import cz.upa.travellogbackend.storage.FileUrlSigner;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

/*
servisní vrstva pro uživatelská nastavení (jazyk, tmavý režim, cestovatelský cíl)
a profilovou fotku, která je uložená jako soubor v adresáři users/{id}/avatar
pokud uživatel nastavení ještě nemá, vytvoří se s výchozími hodnotami
*/
@Service
public class UserSettingService {

    private static final Logger logger = LoggerFactory.getLogger(UserSettingService.class);

    private final UserSettingRepository settingRepository;
    private final UserRepository userRepository;
    private final FileStorageService storage;
    private final FileUrlSigner signer;
    private final CountryRepository countryRepository;
    private final FollowService followService;

    public UserSettingService(UserSettingRepository settingRepository, UserRepository userRepository,
                              FileStorageService storage, FileUrlSigner signer,
                              CountryRepository countryRepository, @org.springframework.context.annotation.Lazy FollowService followService) {
        this.settingRepository = settingRepository;
        this.userRepository = userRepository;
        this.storage = storage;
        this.signer = signer;
        this.countryRepository = countryRepository;
        this.followService = followService;
    }

    @Transactional
    public SettingsResponse getSettings(String email) {
        return toResponse(findOrCreate(email));
    }

    @Transactional
    public SettingsResponse updateSettings(String email, UserSettingDto dto) {
        UserSetting settings = findOrCreate(email);
        settings.setTravelGoal(dto.getTravelGoal() > 0 ? dto.getTravelGoal() : 20);
        settings.setNotificationsEnabled(dto.isNotificationsEnabled());
        settings.setDarkModeEnabled(dto.isDarkModeEnabled());
        settings.setLanguage(dto.getLanguage());
        if (dto.getProfileVisibility() != null) {
            // přepnutí na veřejný účet schválí čekající žádosti o sledování (jako na Instagramu)
            boolean becomesPublic = dto.getProfileVisibility() == cz.upa.travellogbackend.model.ProfileVisibility.PUBLIC
                    && settings.getProfileVisibility() != cz.upa.travellogbackend.model.ProfileVisibility.PUBLIC;
            settings.setProfileVisibility(dto.getProfileVisibility());
            if (becomesPublic) followService.approveAllRequests(settings.getUser());
        }
        if (dto.getActivityAudience() != null) {
            settings.setActivityAudience(dto.getActivityAudience());
        }
        settings.setHomeCountryCode(validHomeCountry(dto.getHomeCountry()));
        return toResponse(settings);
    }

    // nová fotka nahradí předchozí, jejíž soubor se smaže po potvrzení transakce
    @Transactional
    public SettingsResponse setProfilePicture(String email, MultipartFile file) {
        UserSetting settings = findOrCreate(email);
        String previous = settings.getProfilePhotoPath();
        String path = storage.storeImage(file, avatarDirectory(settings)).path();
        settings.setProfilePhotoPath(path);
        if (previous != null) {
            storage.deleteAfterCommit(previous);
        }
        logger.info("Profile picture updated for user {}", email);
        return toResponse(settings);
    }

    @Transactional
    public SettingsResponse removeProfilePicture(String email) {
        UserSetting settings = findOrCreate(email);
        if (settings.getProfilePhotoPath() != null) {
            storage.deleteAfterCommit(settings.getProfilePhotoPath());
            settings.setProfilePhotoPath(null);
        }
        return toResponse(settings);
    }

    private UserSetting findOrCreate(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new NotFoundException("User not found"));
        return settingRepository.findByUserId(user.getId()).orElseGet(() -> {
            logger.info("Settings not found, creating defaults for user ID: {}", user.getId());
            UserSetting defaults = new UserSetting();
            defaults.setUser(user);
            defaults.setTravelGoal(20);
            defaults.setLanguage("en");
            defaults.setNotificationsEnabled(true);
            return settingRepository.save(defaults);
        });
    }

    private String avatarDirectory(UserSetting settings) {
        return "users/" + settings.getUser().getId() + "/avatar";
    }

    private SettingsResponse toResponse(UserSetting settings) {
        String pictureUrl = settings.getProfilePhotoPath() == null ? null : signer.signedUrl(settings.getProfilePhotoPath());
        return new SettingsResponse(settings.getTravelGoal(), settings.isNotificationsEnabled(),
                settings.isDarkModeEnabled(), settings.getLanguage(), settings.getProfileVisibility(), settings.getActivityAudience(), pictureUrl,
                settings.getHomeCountryCode());
    }

    // domovská země musí být stát z číselníku
    private String validHomeCountry(String code) {
        if (code == null || code.isBlank()) return null;
        String iso = code.strip().toLowerCase();
        if (!countryRepository.existsById(iso)) {
            throw new IllegalArgumentException("Unknown country: " + code);
        }
        return iso;
    }
}
