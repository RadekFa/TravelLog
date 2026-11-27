package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.model.LoginEvent;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.repository.LoginEventRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

/*
historie přihlášení: zapisuje pokusy o přihlášení k existujícím účtům a mazání starých záznamů
IP adresa se bere ze spojení (za reverzní proxy ji doplní server.forward-headers-strategy)
*/
@Service
public class LoginHistoryService {

    private static final Logger logger = LoggerFactory.getLogger(LoginHistoryService.class);
    static final int RETENTION_DAYS = 180;

    private final LoginEventRepository repository;

    public LoginHistoryService(LoginEventRepository repository) {
        this.repository = repository;
    }

    @Transactional
    public void record(User user, LoginEvent.Outcome outcome, HttpServletRequest request) {
        String ip = request != null ? request.getRemoteAddr() : null;
        String userAgent = request != null ? request.getHeader("User-Agent") : null;
        repository.save(new LoginEvent(user, outcome, ip, userAgent));
    }

    // jednou denně smaže záznamy starší než doba uchování
    @Scheduled(cron = "0 30 3 * * *")
    @Transactional
    public void deleteExpired() {
        int deleted = repository.deleteOlderThan(LocalDateTime.now().minusDays(RETENTION_DAYS));
        if (deleted > 0) {
            logger.info("Deleted {} login events older than {} days", deleted, RETENTION_DAYS);
        }
    }
}
