package backend.model;

import jakarta.persistence.*;
import lombok.*;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@Entity
@Table(name = "usuarios")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Usuario implements UserDetails {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String nome;

    @Column(nullable = false, unique = true, length = 150)
    private String email;

    @Column(nullable = false)
    private String senha;

    @Column(nullable = false, length = 120)
    private String cidadeBase; // Ex: "Americana, SP"

    @Column(nullable = false)
    private LocalDate dataNascimento;

    @Column(nullable = false)
    @Builder.Default
    private Integer raioPadraoKm = 150;

    // Avatar redimensionado no cliente (Data URL leve, até ~150KB)
    @Column(columnDefinition = "TEXT")
    private String fotoPerfil;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "usuario_esportes", joinColumns = @JoinColumn(name = "usuario_id"))
    @Column(name = "esporte", length = 40)
    @Builder.Default
    private Set<String> esportesPreferidos = new LinkedHashSet<>();

    @ManyToMany(fetch = FetchType.EAGER)
    @JoinTable(
        name = "usuario_clubes_favoritos",
        joinColumns = @JoinColumn(name = "usuario_id"),
        inverseJoinColumns = @JoinColumn(name = "clube_id")
    )
    @Builder.Default
    private Set<Clube> clubesFavoritos = new LinkedHashSet<>();

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role role;

    // Registro auditável de consentimento (Art. 8º da LGPD)
    @Column(nullable = false)
    private boolean consentimentoLgpd;

    @Column(nullable = false)
    private LocalDateTime consentimentoEm;

    @Column(nullable = false, length = 20)
    private String versaoPoliticaPrivacidade;

    @Column(nullable = false, updatable = false)
    private LocalDateTime criadoEm;

    @PrePersist
    protected void onCreate() {
        this.criadoEm = LocalDateTime.now();
        if (this.consentimentoEm == null) {
            this.consentimentoEm = LocalDateTime.now();
        }
        if (this.raioPadraoKm == null) {
            this.raioPadraoKm = 150;
        }
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of(new SimpleGrantedAuthority(role.name()));
    }

    @Override
    public String getPassword() {
        return senha;
    }

    @Override
    public String getUsername() {
        return email;
    }
}