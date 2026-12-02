package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.MentionDto;
import cz.upa.travellogbackend.model.CommentMention;
import cz.upa.travellogbackend.model.TripComment;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.model.UserVisitedCountry;
import cz.upa.travellogbackend.repository.CommentMentionRepository;
import cz.upa.travellogbackend.repository.UserRepository;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/*
označení (@jméno) v komentářích: rozpoznání v textu, uložení a vyhledání
označit jde kohokoli z cestovatelů (ne sebe, ne zablokované účty ani ty, kdo jsou s autorem zablokovaní), nejvýš MAX_MENTIONS;
upozornění ale dostane jen ten, kdo cestu smí vidět (jinak by se k cizím lidem dostal komentář ze soukromé cesty)
*/
@Service
public class MentionService {

    // @jméno ve tvaru uživatelského jména, nesmí navazovat na předchozí znak jména (např. e-mail)
    static final Pattern MENTION = Pattern.compile("(?<![A-Za-z0-9._-])@([A-Za-z0-9._-]{1,64})");
    static final int MAX_MENTIONS = 10;

    private final CommentMentionRepository mentionRepository;
    private final UserRepository userRepository;
    private final PeopleMapper people;

    public MentionService(CommentMentionRepository mentionRepository, UserRepository userRepository, PeopleMapper people) {
        this.mentionRepository = mentionRepository;
        this.userRepository = userRepository;
        this.people = people;
    }

    // jména označená v textu v pořadí výskytu bez opakování; tečka nebo pomlčka na konci věty se k jménu nepočítá
    static List<String> extract(String text) {
        LinkedHashSet<String> names = new LinkedHashSet<>();
        if (text == null) return List.of();
        Matcher m = MENTION.matcher(text);
        while (m.find() && names.size() < MAX_MENTIONS) names.add(m.group(1));
        return List.copyOf(names);
    }

    // uloží označení komentáře (při úpravě je nahradí)
    public void save(User author, UserVisitedCountry trip, TripComment comment) {
        mentionRepository.deleteByCommentId(comment.getId());
        mentionRepository.flush();
        Set<Long> added = new HashSet<>();
        for (String name : extract(comment.getText())) {
            resolve(name)
                    .filter(u -> !u.getId().equals(author.getId()) && !u.isBlocked())
                    .filter(u -> !people.isBlockedBetween(author, u))
                    .filter(u -> added.add(u.getId()))
                    .ifPresent(u -> mentionRepository.save(new CommentMention(comment, u)));
        }
    }

    // označení u komentářů pro zobrazení (bez zablokovaných a skrytých účtů)
    public Map<Long, List<MentionDto>> of(Collection<Long> commentIds, Set<Long> hidden) {
        if (commentIds.isEmpty()) return Map.of();
        return mentionRepository.findByCommentIds(commentIds).stream()
                .filter(m -> !m.getUser().isBlocked() && !hidden.contains(m.getUser().getId()))
                .collect(Collectors.groupingBy(m -> m.getComment().getId(),
                        Collectors.mapping(m -> new MentionDto(m.getUser().getId(), m.getUser().getUsername()), Collectors.toList())));
    }

    // smí uživatel cestu vidět? (autor, nebo podle soukromí autora a bez blokace)
    public boolean canSee(User user, UserVisitedCountry trip) {
        User owner = trip.getUser();
        if (owner.getId().equals(user.getId())) return true;
        return !people.isBlockedBetween(user, owner) && people.canView(user, owner);
    }

    // jméno přesně, jinak bez tečky či pomlčky na konci („@ema.“ na konci věty)
    private Optional<User> resolve(String name) {
        Optional<User> exact = userRepository.findByUsernameIgnoreCase(name);
        if (exact.isPresent()) return exact;
        String trimmed = name.replaceAll("[.-]+$", "");
        return trimmed.isEmpty() || trimmed.equals(name) ? Optional.empty() : userRepository.findByUsernameIgnoreCase(trimmed);
    }
}
