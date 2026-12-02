package backend.model;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "partidas")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Partida {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // ID original da partida na API externa (evita duplicatas nas atualizações diárias)
    @Column(name = "api_external_id", unique = true, nullable = false)
    private Long apiExternalId;

    @Column(nullable = false)
    private String campeonato;

    @Column(name = "campeonato_logo")
    private String campeonatoLogo;

    @Column(name = "time_casa", nullable = false)
    private String timeCasa;

    @Column(name = "time_casa_logo")
    private String timeCasaLogo;

    @Column(name = "time_visitante", nullable = false)
    private String timeVisitante;

    @Column(name = "time_visitante_logo")
    private String timeVisitanteLogo;

    @Column(name = "data_hora", nullable = false)
    private LocalDateTime dataHora;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "estadio_id", nullable = false)
    private Estadio estadio;
}