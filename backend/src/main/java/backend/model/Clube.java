package backend.model;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(
    name = "clubes",
    uniqueConstraints = @UniqueConstraint(columnNames = {"api_external_id", "esporte"})
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Clube {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "api_external_id")
    private Integer apiExternalId;

    @Column(nullable = false, length = 120)
    private String nome;

    @Column(length = 500)
    private String logoUrl;

    @Column(nullable = false, length = 40)
    private String esporte; // Ex: "FUTEBOL", "BASQUETE", "VOLEI"

    @Column(length = 80)
    private String pais;
}