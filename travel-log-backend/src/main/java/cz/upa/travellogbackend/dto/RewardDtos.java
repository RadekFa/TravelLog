package cz.upa.travellogbackend.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/*
DTO stránky Odměny: stav mílí, denní odměna se sérií, kolo štěstí, denní úkoly, obchod a zakoupené odměny
texty odměn a úkolů jsou ve frontendu podle kódů
*/
public final class RewardDtos {

    private RewardDtos() {}

    // claimable = je co vyzvednout (denní odměna, točení, splněný úkol) – tečka u štítku mílí
    public record Overview(long balance, Checkin checkin, Wheel wheel, List<Quest> quests, QuestBonus questBonus,
                           List<ShopItem> shop, List<Purchase> purchases, boolean claimable) {}

    // denní odměna: série dní v řadě, den v sedmidenním cyklu (1–7) a odměny jednotlivých dní
    public record Checkin(boolean claimedToday, int streak, int day, List<Integer> rewards) {}

    public record Wheel(int spinsLeft, List<Integer> segments) {}

    public record Quest(String code, int target, long progress, boolean completed, boolean claimed, int reward) {}

    public record QuestBonus(int reward, boolean available, boolean claimed) {}

    public record ShopItem(String code, int cost, String kind) {}

    public record Purchase(Long id, String code, String voucherCode, LocalDateTime createdAt, LocalDate validUntil) {}

    // výsledek točení: index výseče, získané míle a nový stav stránky
    public record SpinResult(int segment, int amount, Overview overview) {}
}
