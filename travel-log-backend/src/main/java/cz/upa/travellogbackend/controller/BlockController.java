package cz.upa.travellogbackend.controller;

import cz.upa.travellogbackend.dto.PersonDto;
import cz.upa.travellogbackend.service.BlockService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

// blokování jiných cestovatelů
@RestController
@RequestMapping("/api/blocks")
public class BlockController {

    private final BlockService blockService;

    public BlockController(BlockService blockService) {
        this.blockService = blockService;
    }

    @GetMapping
    public List<PersonDto> getBlocked(Authentication auth) {
        return blockService.getBlocked(auth.getName());
    }

    @PutMapping("/{userId}")
    public PersonDto block(@PathVariable Long userId, Authentication auth) {
        return blockService.block(auth.getName(), userId);
    }

    @DeleteMapping("/{userId}")
    public PersonDto unblock(@PathVariable Long userId, Authentication auth) {
        return blockService.unblock(auth.getName(), userId);
    }
}
