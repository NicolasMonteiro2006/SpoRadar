package backend.dto;

import java.time.LocalDateTime;

public record PartidaProximaDTO(
        Long id,
        String campeonato,
        String campeonatoLogo,
        String timeCasa,
        String timeCasaLogo,
        String timeVisitante,
        String timeVisitanteLogo,
        LocalDateTime dataHora,
        String estadio,
        String cidadeEstadio,
        double latitude,
        double longitude,
        double distanciaKm
) {}