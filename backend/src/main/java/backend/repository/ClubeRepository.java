package backend.repository;

import backend.model.Clube;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ClubeRepository extends JpaRepository<Clube, Long> {
    Optional<Clube> findByApiExternalIdAndEsporteIgnoreCase(Integer apiExternalId, String esporte);
    Optional<Clube> findByNomeIgnoreCaseAndEsporteIgnoreCase(String nome, String esporte);
    List<Clube> findTop15ByEsporteIgnoreCaseAndNomeContainingIgnoreCaseOrderByNomeAsc(String esporte, String nome);
    List<Clube> findTop20ByEsporteIgnoreCaseOrderByNomeAsc(String esporte);
}