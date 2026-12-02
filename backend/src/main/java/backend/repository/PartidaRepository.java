package backend.repository;

import backend.model.Partida;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface PartidaRepository extends JpaRepository<Partida, Long> {

    Optional<Partida> findByApiExternalId(Long apiExternalId);

    @Query(value = """
        SELECT p.id, 
               ROUND(CAST(ST_Distance(e.localizacao::geography, ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography) / 1000.0 AS numeric), 1) AS distancia_km
        FROM partidas p
        INNER JOIN estadios e ON p.estadio_id = e.id
        WHERE p.data_hora >= :dataInicio
          AND p.data_hora <= :dataFim
          AND ST_DWithin(
                e.localizacao::geography,
                ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography,
                :raioMetros
          )
        ORDER BY distancia_km ASC, p.data_hora ASC
        """, nativeQuery = true)
    List<Object[]> buscarPartidasProximas(
            @Param("lat") double lat,
            @Param("lon") double lon,
            @Param("raioMetros") double raioMetros,
            @Param("dataInicio") LocalDateTime dataInicio,
            @Param("dataFim") LocalDateTime dataFim
    );
}