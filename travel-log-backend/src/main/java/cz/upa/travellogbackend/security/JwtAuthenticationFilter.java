package cz.upa.travellogbackend.security;

import cz.upa.travellogbackend.repository.UserRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority; // PŘIDÁNO
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Collections;
import java.util.List;

/*
bezpečnostní filtr pro zachycení a ověření jwt tokenu v každém požadavku
získává autentizační řetězec z hlavičky authorization
provádí extrakci tokenu a identifikaci uživatele a jeho role
vytváří autentizační objekt se seznamem oprávnění pro spring security
*/
@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    @Autowired
    private JwtUtils jwtUtils;

    @Autowired
    private UserRepository userRepository;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        String authHeader = request.getHeader("Authorization");
        String token = null;
        String email = null;

        // token se nejdřív ověří; čtení e-mailu z neplatného nebo prošlého tokenu by vyhodilo výjimku (HTTP 500)
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            token = authHeader.substring(7);
            if (jwtUtils.validateToken(token)) {
                email = jwtUtils.getEmailFromToken(token);
                // zablokovaný účet přestane fungovat okamžitě, ne až po vypršení tokenu
                if (userRepository.existsByEmailAndBlockedAtIsNotNull(email)) {
                    email = null;
                }
            }
        }

        if (email != null && SecurityContextHolder.getContext().getAuthentication() == null) {
            // ZÍSKÁNÍ ROLE Z TOKENU
            String role = jwtUtils.getRoleFromToken(token);

            // PŘEVOD ROLE NA AUTORITU (Spring vyžaduje SimpleGrantedAuthority)
            List<SimpleGrantedAuthority> authorities = Collections.singletonList(new SimpleGrantedAuthority(role));

            UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                    email,
                    null,
                    authorities
            );

            authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
            SecurityContextHolder.getContext().setAuthentication(authToken);
        }

        filterChain.doFilter(request, response);
    }
}