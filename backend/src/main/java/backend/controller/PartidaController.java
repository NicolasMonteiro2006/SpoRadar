package backend.controller;

import backend.dto.PartidaProximaDTO;
import backend.repository.PartidaRepository;
import backend.service.FutebolSyncService;
import backend.service.GeocodingService;
import org.locationtech.jts.geom.Point;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/partidas")
@CrossOrigin(origins = "*")
public class PartidaController {

    private final PartidaRepository partidaRepository;
    private final GeocodingService geocodingService;
    private final FutebolSyncService futebolSyncService;

    public PartidaController(
            PartidaRepository partidaRepository,
            GeocodingService geocodingService,
            FutebolSyncService futebolSyncService) {
        this.partidaRepository = partidaRepository;
        this.geocodingService = geocodingService;
        this.futebolSyncService = futebolSyncService;
    }

    /**
     * Sincroniza jogos via API-Football.
     * Ex: POST http://localhost:8080/api/partidas/sincronizar?dias=2
     */
    @PostMapping("/sincronizar")
    public ResponseEntity<?> sincronizar(@RequestParam(defaultValue = "2") int dias) {
        int total = futebolSyncService.sincronizarProximosDias(dias);
        return ResponseEntity.ok(Map.of(
                "mensagem", "Sincronização concluída com sucesso!",
                "partidasImportadas", total
        ));
    }

    /**
     * Busca jogos próximos a uma cidade (ou coordenadas) dentro de um raio em km.
     * Ex: GET http://localhost:8080/api/partidas/proximas?cidade=Americana, SP&raioKm=150&dias=7
     */
    @GetMapping("/proximas")
    public ResponseEntity<?> buscarProximas(
            @RequestParam(required = false) String cidade,
            @RequestParam(required = false) Double lat,
            @RequestParam(required = false) Double lon,
            @RequestParam(defaultValue = "100") double raioKm,
            @RequestParam(defaultValue = "7") int dias) {

        double latitudeBusca;
        double longitudeBusca;

        if (lat != null && lon != null) {
            latitudeBusca = lat;
            longitudeBusca = lon;
        } else if (cidade != null && !cidade.isBlank()) {
            Optional<Point> ponto = geocodingService.buscarCoordenadas(cidade + ", Brasil");
            if (ponto.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("erro", "Não foi possível localizar a cidade: " + cidade));
            }
            latitudeBusca = ponto.get().getY();
            longitudeBusca = ponto.get().getX();
        } else {
            return ResponseEntity.badRequest().body(Map.of("erro", "Informe o parâmetro 'cidade' ou 'lat' e 'lon'."));
        }

        LocalDateTime agora = LocalDateTime.now();
        LocalDateTime limite = agora.plusDays(dias);
        double raioMetros = raioKm * 1000.0;

        List<Object[]> resultados = partidaRepository.buscarPartidasProximas(
                latitudeBusca, longitudeBusca, raioMetros, agora, limite
        );

        List<PartidaProximaDTO> partidas = resultados.stream().map(row -> {
            Long id = ((Number) row[0]).longValue();
            double distanciaKm = ((Number) row[1]).doubleValue();

            var partidaEntity = partidaRepository.findById(id).orElseThrow();
            var estadio = partidaEntity.getEstadio();

            return new PartidaProximaDTO(
                    partidaEntity.getId(),
                    partidaEntity.getCampeonato(),
                    partidaEntity.getCampeonatoLogo(),
                    partidaEntity.getTimeCasa(),
                    partidaEntity.getTimeCasaLogo(),
                    partidaEntity.getTimeVisitante(),
                    partidaEntity.getTimeVisitanteLogo(),
                    partidaEntity.getDataHora(),
                    estadio.getNome(),
                    estadio.getCidade(),
                    estadio.getLocalizacao().getY(),
                    estadio.getLocalizacao().getX(),
                    distanciaKm
            );
        }).toList();

        return ResponseEntity.ok(Map.of(
                "centroBusca", Map.of("lat", latitudeBusca, "lon", longitudeBusca),
                "raioKm", raioKm,
                "totalEncontrado", partidas.size(),
                "partidas", partidas
        ));
    }
}