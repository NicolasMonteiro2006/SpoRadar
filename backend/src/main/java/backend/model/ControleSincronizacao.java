package backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "controle_sincronizacao")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ControleSincronizacao {

    @Id
    @Column(length = 50)
    private String chave;

    @Column(nullable = false)
    private LocalDateTime executadoEm;
}