package backend.controller;

import backend.dto.AuthDTOs.*;
import backend.model.Clube;
import backend.model.Usuario;
import backend.repository.ClubeRepository;
import backend.repository.UsuarioRepository;
import backend.security.JwtService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/usuarios")
public class UsuarioLgpdController {

    private final UsuarioRepository usuarioRepository;
    private final ClubeRepository clubeRepository;
    private final JwtService jwtService;

    public UsuarioLgpdController(
            UsuarioRepository usuarioRepository,
            ClubeRepository clubeRepository,
            JwtService jwtService) {
        this.usuarioRepository = usuarioRepository;
        this.clubeRepository = clubeRepository;
        this.jwtService = jwtService;
    }

    @PutMapping("/me")
    public ResponseEntity<?> atualizarDados(
            @AuthenticationPrincipal Usuario usuario,
            @Valid @RequestBody AtualizacaoPerfilRequest req) {

        String novoEmail = req.email().trim().toLowerCase();
        if (!usuario.getEmail().equalsIgnoreCase(novoEmail)
                && usuarioRepository.existsByEmailIgnoreCase(novoEmail)) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("erro", "Este e-mail já está em uso por outra conta."));
        }

        usuario.setNome(req.nome().trim());
        usuario.setEmail(novoEmail);
        usuario.setCidadeBase(req.cidadeBase().trim());
        if (req.raioPadraoKm() != null) {
            usuario.setRaioPadraoKm(req.raioPadraoKm());
        }
        if (req.fotoPerfil() != null) {
            usuario.setFotoPerfil(req.fotoPerfil().isBlank() ? null : req.fotoPerfil());
        }
        if (req.esportesPreferidos() != null) {
            usuario.setEsportesPreferidos(new LinkedHashSet<>(req.esportesPreferidos()));
        }
        if (req.clubesFavoritosIds() != null) {
            Set<Clube> clubes = new LinkedHashSet<>(clubeRepository.findAllById(req.clubesFavoritosIds()));
            usuario.setClubesFavoritos(clubes);
        }

        usuarioRepository.save(usuario);
        String novoToken = jwtService.gerarToken(usuario);
        return ResponseEntity.ok(AuthController.toAuthResponse(novoToken, usuario));
    }

    @DeleteMapping("/me")
    public ResponseEntity<?> excluirMinhaConta(@AuthenticationPrincipal Usuario usuario) {
        usuarioRepository.delete(usuario);
        return ResponseEntity.ok(Map.of(
                "mensagem", "Conta e dados pessoais excluídos permanentemente."
        ));
    }
}