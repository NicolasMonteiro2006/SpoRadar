package backend.repository;

import backend.model.Estadio;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface EstadioRepository extends JpaRepository<Estadio, Long> {
    Optional<Estadio> findByNomeIgnoreCase(String nome);
    Optional<Estadio> findByNomeIgnoreCaseAndCidadeIgnoreCase(String nome, String cidade);
}