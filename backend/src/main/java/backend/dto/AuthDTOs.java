package backend.dto;

import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;

public class AuthDTOs {

    public record ClubeResumoDTO(
            Long id,
            String nome,
            String logoUrl,
            String esporte
    ) {}

    public record CadastroRequest(
            @NotBlank(message = "O nome é obrigatório.")
            @Size(min = 2, max = 100)
            String nome,

            @NotBlank(message = "O e-mail é obrigatório.")
            @Email(message = "Formato de e-mail inválido.")
            String email,

            @NotBlank(message = "A senha é obrigatória.")
            @Size(min = 8, max = 72, message = "A senha deve ter no mínimo 8 caracteres.")
            String senha,

            @NotBlank(message = "A cidade base é obrigatória.")
            @Size(max = 120)
            String cidadeBase,

            @NotNull(message = "A data de nascimento é obrigatória.")
            @Past(message = "A data de nascimento deve estar no passado.")
            LocalDate dataNascimento,

            @Min(20) @Max(400)
            Integer raioPadraoKm,

            Set<String> esportesPreferidos,

            List<Long> clubesFavoritosIds,

            @Size(max = 350000, message = "A foto de perfil excede o tamanho permitido.")
            String fotoPerfil,

            @AssertTrue(message = "É obrigatório aceitar a Política de Privacidade (LGPD).")
            boolean consentimentoLgpd
    ) {}

    public record LoginRequest(
            @NotBlank(message = "O e-mail é obrigatório.")
            @Email
            String email,

            @NotBlank(message = "A senha é obrigatória.")
            String senha
    ) {}

    public record AuthResponse(
            String token,
            String nome,
            String email,
            String role,
            String cidadeBase,
            Integer raioPadraoKm,
            String fotoPerfil,
            Set<String> esportesPreferidos,
            List<ClubeResumoDTO> clubesFavoritos
    ) {}

    public record AtualizacaoPerfilRequest(
            @NotBlank(message = "O nome é obrigatório.")
            @Size(min = 2, max = 100)
            String nome,

            @NotBlank(message = "O e-mail é obrigatório.")
            @Email
            String email,

            @NotBlank(message = "A cidade base é obrigatória.")
            @Size(max = 120)
            String cidadeBase,

            @Min(20) @Max(400)
            Integer raioPadraoKm,

            Set<String> esportesPreferidos,

            List<Long> clubesFavoritosIds,

            @Size(max = 350000)
            String fotoPerfil
    ) {}
}