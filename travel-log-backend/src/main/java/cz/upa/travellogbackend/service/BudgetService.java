package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.BudgetDtos;
import cz.upa.travellogbackend.dto.VisitDto;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.TripExpense;
import cz.upa.travellogbackend.model.UserVisitedCountry;
import cz.upa.travellogbackend.repository.UserVisitedCountryRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/*
servisní vrstva rozpočtu cesty: plánovaná částka a výdaje
rozpočet i výdaje vidí jen vlastník cesty (přátelům se neposílají)
po změně výdajů se synchronizují úspěchy (počet výdajů, cesty s vedenými výdaji)
*/
@Service
public class BudgetService {

    private final VisitService visitService;
    private final UserVisitedCountryRepository visitRepository;
    private final AchievementService achievementService;
    private final VisitMapper mapper;

    public BudgetService(VisitService visitService, UserVisitedCountryRepository visitRepository,
                         AchievementService achievementService, VisitMapper mapper) {
        this.visitService = visitService;
        this.visitRepository = visitRepository;
        this.achievementService = achievementService;
        this.mapper = mapper;
    }

    @Transactional
    public VisitDto setBudget(String email, Long visitId, BudgetDtos.BudgetRequest request) {
        UserVisitedCountry visit = visitService.findOwnedVisit(email, visitId);
        visit.setBudgetAmount(request.amount());
        visit.setBudgetCurrency(request.currency());
        return mapper.toDto(visit);
    }

    @Transactional
    public VisitService.VisitResult addExpense(String email, Long visitId, BudgetDtos.ExpenseRequest request) {
        UserVisitedCountry visit = visitService.findOwnedVisit(email, visitId);
        TripExpense expense = new TripExpense();
        expense.setCategory(request.category());
        expense.setAmount(request.amount());
        expense.setCurrency(request.currency());
        expense.setNote(request.note() == null || request.note().isBlank() ? null : request.note().strip());
        visit.addExpense(expense);
        visitRepository.flush(); // přidělí výdaji id dřív, než ho vrátíme klientovi
        return new VisitService.VisitResult(mapper.toDto(visit), achievementService.syncAchievements(visit.getUser()));
    }

    @Transactional
    public VisitDto deleteExpense(String email, Long visitId, Long expenseId) {
        UserVisitedCountry visit = visitService.findOwnedVisit(email, visitId);
        TripExpense expense = visit.getExpenses().stream()
                .filter(e -> e.getId().equals(expenseId))
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Expense not found"));
        visit.getExpenses().remove(expense);
        visitRepository.flush();
        achievementService.syncAchievements(visit.getUser());
        return mapper.toDto(visit);
    }
}
