package backend.model;

import jakarta.persistence.*;
import lombok.*;
import org.locationtech.jts.geom.Point;

@Entity
@Table(
    name = "estadios",
    uniqueConstraints = @UniqueConstraint(columnNames = {"nome", "cidade"})
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Estadio {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String nome;

    private String cidade;
    private String pais;

    // Armazena Longitude (X) e Latitude (Y) no formato geográfico GPS (SRID 4326)
    @Column(columnDefinition = "geometry(Point, 4326)")
    private Point localizacao;
}