package cz.upa.travellogbackend.controller;

import cz.upa.travellogbackend.dto.WishlistDtos;
import cz.upa.travellogbackend.service.WishlistService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/*
rest api seznamu přání přihlášeného uživatele (státy, které chce navštívit)
stát se přidává a odebírá podle ISO kódu; PUT je idempotentní
*/
@RestController
@RequestMapping("/api/wishlist")
public class WishlistController {

    private final WishlistService wishlistService;

    public WishlistController(WishlistService wishlistService) {
        this.wishlistService = wishlistService;
    }

    @GetMapping
    public List<WishlistDtos.Item> getWishlist(Authentication auth) {
        return wishlistService.getWishlist(auth.getName());
    }

    @PutMapping("/{countryCode}")
    public WishlistDtos.Result add(@PathVariable String countryCode, Authentication auth) {
        return wishlistService.add(auth.getName(), countryCode);
    }

    @DeleteMapping("/{countryCode}")
    public List<WishlistDtos.Item> remove(@PathVariable String countryCode, Authentication auth) {
        return wishlistService.remove(auth.getName(), countryCode);
    }
}
