package backend.controller;

import backend.model.Clube;
import backend.repository.ClubeRepository;
import backend.service.FutebolSyncService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/clubes")
public class ClubeController {

    private final ClubeRepository clubeRepository;
    private final FutebolSyncService futebolSyncService;

    public ClubeController(ClubeRepository clubeRepository, FutebolSyncService futebolSyncService) {
        this.clubeRepository = clubeRepository;
        this.futebolSyncService = futebolSyncService;
    }

    // Endpoint público usado pelo autocomplete da página /cadastro
    @GetMapping
    public ResponseEntity<List<Clube>> listarClubes(
            @RequestParam(defaultValue = "FUTEBOL") String esporte,
            @RequestParam(required = false) String busca) {

        if (busca == null || busca.trim().isEmpty()) {
            return ResponseEntity.ok(
                    clubeRepository.findTop20ByEsporteIgnoreCaseOrderByNomeAsc(esporte)
            );
        }

        return ResponseEntity.ok(
                clubeRepository.findTop15ByEsporteIgnoreCaseAndNomeContainingIgnoreCaseOrderByNomeAsc(
                        esporte, busca.trim()
                )
        );
    }

    // Endpoint protegido (ROLE_ADMIN) para popular todos os clubes brasileiros de uma vez
    @PostMapping("/sincronizar-brasil")
    public ResponseEntity<?> sincronizarClubesBrasil() {
        int total = futebolSyncService.importarClubesBrasil();
        return ResponseEntity.ok(Map.of(
                "mensagem", "Catálogo de clubes atualizado com sucesso.",
                "totalImportados", total
        ));
    }
}