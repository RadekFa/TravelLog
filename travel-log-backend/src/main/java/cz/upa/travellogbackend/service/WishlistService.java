package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.AchievementDto;
import cz.upa.travellogbackend.dto.WishlistDtos;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.Country;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.model.UserVisitedCountry;
import cz.upa.travellogbackend.model.WishlistItem;
import cz.upa.travellogbackend.repository.CountryRepository;
import cz.upa.travellogbackend.repository.UserRepository;
import cz.upa.travellogbackend.repository.UserVisitedCountryRepository;
import cz.upa.travellogbackend.repository.WishlistRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;

/*
servisní vrstva seznamu přání: přidání a odebrání státu, přehled se stavem splnění
přidání je idempotentní (stát už na seznamu se nepřidá podruhé)
po každé změně se synchronizují úspěchy (velikost seznamu); splněné sny přibývají se zápisem cest
*/
@Service
public class WishlistService {

    private final WishlistRepository wishlistRepository;
    private final UserRepository userRepository;
    private final CountryRepository countryRepository;
    private final UserVisitedCountryRepository visitRepository;
    private final AchievementService achievementService;

    public WishlistService(WishlistRepository wishlistRepository, UserRepository userRepository,
                           CountryRepository countryRepository, UserVisitedCountryRepository visitRepository,
                           AchievementService achievementService) {
        this.wishlistRepository = wishlistRepository;
        this.userRepository = userRepository;
        this.countryRepository = countryRepository;
        this.visitRepository = visitRepository;
        this.achievementService = achievementService;
    }

    @Transactional(readOnly = true)
    public List<WishlistDtos.Item> getWishlist(String email) {
        return items(findUser(email));
    }

    @Transactional
    public WishlistDtos.Result add(String email, String countryCode) {
        User user = findUser(email);
        Country country = countryRepository.findById(countryCode.toLowerCase())
                .orElseThrow(() -> new NotFoundException("Country not found"));
        if (wishlistRepository.findByUserIdAndCountryIsoCode(user.getId(), country.getIsoCode()).isEmpty()) {
            wishlistRepository.save(new WishlistItem(user, country));
        }
        List<AchievementDto> unlocked = achievementService.syncAchievements(user);
        return new WishlistDtos.Result(items(user), unlocked);
    }

    @Transactional
    public List<WishlistDtos.Item> remove(String email, String countryCode) {
        User user = findUser(email);
        wishlistRepository.findByUserIdAndCountryIsoCode(user.getId(), countryCode.toLowerCase())
                .ifPresent(wishlistRepository::delete);
        wishlistRepository.flush();
        achievementService.syncAchievements(user);
        return items(user);
    }

    private List<WishlistDtos.Item> items(User user) {
        List<UserVisitedCountry> trips = visitRepository.findByUserId(user.getId());
        LocalDate today = LocalDate.now();
        return wishlistRepository.findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .map(item -> new WishlistDtos.Item(item.getCountry().getIsoCode(), item.getCreatedAt(), fulfilledOn(item, trips, today)))
                .toList();
    }

    // den příjezdu první cesty, která sen splnila (naplánovaná cesta, která ještě nezačala, se nepočítá)
    static LocalDate fulfilledOn(WishlistItem item, List<UserVisitedCountry> trips, LocalDate today) {
        return trips.stream()
                .filter(trip -> !trip.getArrivalDate().isAfter(today))
                .filter(item::isFulfilledBy)
                .map(UserVisitedCountry::getArrivalDate)
                .min(Comparator.naturalOrder())
                .orElse(null);
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email).orElseThrow(() -> new NotFoundException("User not found"));
    }
}
