package backend.controller;

import backend.dto.AuthDTOs.*;
import backend.model.Clube;
import backend.model.Role;
import backend.model.Usuario;
import backend.repository.ClubeRepository;
import backend.repository.UsuarioRepository;
import backend.security.JwtService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Period;
import java.util.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private static final String VERSAO_POLITICA_ATUAL = "1.0-LGPD";
    private static final int IDADE_MINIMA = 16;

    private final UsuarioRepository usuarioRepository;
    private final ClubeRepository clubeRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuthenticationManager authenticationManager;

    public AuthController(
            UsuarioRepository usuarioRepository,
            ClubeRepository clubeRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            AuthenticationManager authenticationManager) {
        this.usuarioRepository = usuarioRepository;
        this.clubeRepository = clubeRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.authenticationManager = authenticationManager;
    }

    @PostMapping("/cadastro")
    public ResponseEntity<?> cadastrar(@Valid @RequestBody CadastroRequest req) {
        String emailNormalizado = req.email().trim().toLowerCase();

        if (usuarioRepository.existsByEmailIgnoreCase(emailNormalizado)) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("erro", "Já existe uma conta cadastrada com este e-mail."));
        }

        int idade = Period.between(req.dataNascimento(), LocalDate.now()).getYears();
        if (idade < IDADE_MINIMA) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("erro", "É necessário ter pelo menos " + IDADE_MINIMA + " anos para criar uma conta."));
        }

        Role roleInicial = usuarioRepository.count() == 0 ? Role.ROLE_ADMIN : Role.ROLE_USER;

        Set<String> esportes = req.esportesPreferidos() != null && !req.esportesPreferidos().isEmpty()
                ? new LinkedHashSet<>(req.esportesPreferidos())
                : new LinkedHashSet<>(Set.of("FUTEBOL"));

        Set<Clube> clubes = new LinkedHashSet<>();
        if (req.clubesFavoritosIds() != null && !req.clubesFavoritosIds().isEmpty()) {
            clubes.addAll(clubeRepository.findAllById(req.clubesFavoritosIds()));
        }

        Usuario novo = Usuario.builder()
                .nome(req.nome().trim())
                .email(emailNormalizado)
                .senha(passwordEncoder.encode(req.senha()))
                .cidadeBase(req.cidadeBase().trim())
                .dataNascimento(req.dataNascimento())
                .raioPadraoKm(req.raioPadraoKm() != null ? req.raioPadraoKm() : 150)
                .fotoPerfil(req.fotoPerfil())
                .esportesPreferidos(esportes)
                .clubesFavoritos(clubes)
                .role(roleInicial)
                .consentimentoLgpd(true)
                .consentimentoEm(LocalDateTime.now())
                .versaoPoliticaPrivacidade(VERSAO_POLITICA_ATUAL)
                .build();

        usuarioRepository.save(novo);
        String token = jwtService.gerarToken(novo);

        return ResponseEntity.status(HttpStatus.CREATED).body(toAuthResponse(token, novo));
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest req) {
        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(req.email().trim().toLowerCase(), req.senha())
            );
        } catch (BadCredentialsException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("erro", "E-mail ou senha inválidos."));
        }

        Usuario usuario = usuarioRepository.findByEmailIgnoreCase(req.email().trim())
                .orElseThrow();

        String token = jwtService.gerarToken(usuario);
        return ResponseEntity.ok(toAuthResponse(token, usuario));
    }

    public static AuthResponse toAuthResponse(String token, Usuario u) {
        List<ClubeResumoDTO> clubesDto = u.getClubesFavoritos().stream()
                .map(c -> new ClubeResumoDTO(c.getId(), c.getNome(), c.getLogoUrl(), c.getEsporte()))
                .toList();

        return new AuthResponse(
                token,
                u.getNome(),
                u.getEmail(),
                u.getRole().name(),
                u.getCidadeBase(),
                u.getRaioPadraoKm(),
                u.getFotoPerfil(),
                u.getEsportesPreferidos(),
                clubesDto
        );
    }
}