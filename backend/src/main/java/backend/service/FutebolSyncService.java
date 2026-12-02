package backend.service;

import backend.model.Clube;
import backend.model.ControleSincronizacao;
import backend.model.Estadio;
import backend.model.Partida;
import backend.repository.ClubeRepository;
import backend.repository.ControleSincronizacaoRepository;
import backend.repository.EstadioRepository;
import backend.repository.PartidaRepository;
import org.locationtech.jts.geom.Point;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

@Service
public class FutebolSyncService {

    private static final String CHAVE_SYNC_HORARIA = "FUTEBOL_HORARIO";

    private final RestClient restClient;
    private final EstadioRepository estadioRepository;
    private final PartidaRepository partidaRepository;
    private final ClubeRepository clubeRepository;
    private final ControleSincronizacaoRepository controleRepository;
    private final GeocodingService geocodingService;

    private record ApiFootballResponse(List<FixtureItem> response) {}
    private record FixtureItem(FixtureInfo fixture, LeagueInfo league, TeamsInfo teams) {}
    private record FixtureInfo(Long id, String date, VenueInfo venue, StatusInfo status) {}
    private record VenueInfo(String name, String city) {}
    private record LeagueInfo(Integer id, String name, String logo, String country) {}
    private record TeamsInfo(TeamDetail home, TeamDetail away) {}
    private record TeamDetail(Integer id, String name, String logo) {}
    private record StatusInfo(String shortStatus, String longStatus) {
    // Mapeamento para o campo JSON "short" da API-Football
    @com.fasterxml.jackson.annotation.JsonProperty("short")
    public String shortStatus() { return shortStatus; }
    }

    private record ApiTeamsResponse(List<TeamWrapper> response) {}
    private record TeamWrapper(TeamInfo team) {}
    private record TeamInfo(Integer id, String name, String country, String logo, Boolean national) {}

    

    public FutebolSyncService(
            @Value("${api.football.url}") String apiUrl,
            @Value("${api.football.key}") String apiKey,
            EstadioRepository estadioRepository,
            PartidaRepository partidaRepository,
            ClubeRepository clubeRepository,
            ControleSincronizacaoRepository controleRepository,
            GeocodingService geocodingService) {

        this.estadioRepository = estadioRepository;
        this.partidaRepository = partidaRepository;
        this.clubeRepository = clubeRepository;
        this.controleRepository = controleRepository;
        this.geocodingService = geocodingService;

        this.restClient = RestClient.builder()
                .baseUrl(apiUrl)
                .defaultHeader("x-apisports-key", apiKey)
                .build();
    }

    @Scheduled(cron = "0 0 * * * *")
    @EventListener(ApplicationReadyEvent.class)
    public void sincronizarAgendado() {
        LocalDateTime agora = LocalDateTime.now(ZoneId.of("America/Sao_Paulo"));
        Optional<ControleSincronizacao> controle = controleRepository.findById(CHAVE_SYNC_HORARIA);

        if (controle.isPresent() && controle.get().getExecutadoEm().plusMinutes(55).isAfter(agora)) {
            System.out.println("Sincronização automática ignorada: já executada às " + controle.get().getExecutadoEm());
            return;
        }

        System.out.println("Iniciando sincronização automática horária de partidas...");
        int total = sincronizarProximosDias(2);
        System.out.println("Sincronização horária concluída: " + total + " partidas processadas.");
    }

    public int sincronizarProximosDias(int dias) {
        int partidasSalvas = 0;
        LocalDate hoje = LocalDate.now(ZoneId.of("America/Sao_Paulo"));

        for (int i = 0; i < dias; i++) {
            String dataConsulta = hoje.plusDays(i).toString();
            partidasSalvas += importarJogosPorData(dataConsulta);
        }

        ControleSincronizacao registro = ControleSincronizacao.builder()
                .chave(CHAVE_SYNC_HORARIA)
                .executadoEm(LocalDateTime.now(ZoneId.of("America/Sao_Paulo")))
                .build();
        controleRepository.save(registro);

        return partidasSalvas;
    }

    public int importarJogosPorData(String data) {
        int contador = 0;
        try {
            ApiFootballResponse resposta = restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/fixtures")
                            .queryParam("date", data)
                            .queryParam("timezone", "America/Sao_Paulo")
                            .build())
                    .retrieve()
                    .body(ApiFootballResponse.class);

            if (resposta == null || resposta.response() == null) {
                return 0;
            }

            for (FixtureItem item : resposta.response()) {
                if (item.fixture() != null && item.fixture().status() != null) {
                    String st = item.fixture().status().shortStatus();
                    if (st != null && List.of("CANC", "PST", "SUSP", "ABD", "WO").contains(st.toUpperCase())) {
                        continue;
                    }
                }

                String nomeLiga = item.league().name();
                if (nomeLiga != null && (nomeLiga.contains("U20") || nomeLiga.contains("U17") || nomeLiga.contains("Youth"))) {
                    continue;
                }

                // Popula tabela de clubes passivamente sem gastar cota extra
                if (item.teams() != null) {
                    registrarOuAtualizarClube(item.teams().home(), "Brazil");
                    registrarOuAtualizarClube(item.teams().away(), "Brazil");
                }

                if (item.fixture() == null || item.fixture().venue() == null || item.fixture().venue().name() == null) {
                    continue;
                }

                Estadio estadio = obterOuCriarEstadio(
                        item.fixture().venue().name(),
                        item.fixture().venue().city(),
                        "Brazil"
                );
                if (estadio == null || estadio.getLocalizacao() == null) {
                    continue;
                }

                Partida partida = partidaRepository.findByApiExternalId(item.fixture().id())
                        .orElse(new Partida());

                partida.setApiExternalId(item.fixture().id());
                partida.setCampeonato(nomeLiga);
                partida.setCampeonatoLogo(item.league().logo());
                partida.setTimeCasa(item.teams().home().name());
                partida.setTimeCasaLogo(item.teams().home().logo());
                partida.setTimeVisitante(item.teams().away().name());
                partida.setTimeVisitanteLogo(item.teams().away().logo());
                partida.setEstadio(estadio);

                OffsetDateTime odt = OffsetDateTime.parse(item.fixture().date());
                partida.setDataHora(odt.atZoneSameInstant(ZoneId.of("America/Sao_Paulo")).toLocalDateTime());

                partidaRepository.save(partida);
                contador++;
            }
        } catch (Exception e) {
            System.err.println("Erro ao importar jogos da data " + data + ": " + e.getMessage());
        }
        return contador;
    }

    /**
     * Carga única (1 requisição) para popular todos os clubes brasileiros no banco.
     */
    public int importarClubesBrasil() {
        int salvos = 0;
        try {
            ApiTeamsResponse resposta = restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/teams")
                            .queryParam("country", "Brazil")
                            .build())
                    .retrieve()
                    .body(ApiTeamsResponse.class);

            if (resposta == null || resposta.response() == null) {
                return 0;
            }

            for (TeamWrapper wrapper : resposta.response()) {
                TeamInfo info = wrapper.team();
                if (info == null || info.name() == null || Boolean.TRUE.equals(info.national())) {
                    continue;
                }
                registrarOuAtualizarClube(new TeamDetail(info.id(), info.name(), info.logo()), "Brazil");
                salvos++;
            }
        } catch (Exception e) {
            System.err.println("Erro ao importar clubes do Brasil: " + e.getMessage());
        }
        return salvos;
    }

    private void registrarOuAtualizarClube(TeamDetail detail, String pais) {
        if (detail == null || detail.name() == null || detail.name().isBlank()) {
            return;
        }

        Optional<Clube> existente = detail.id() != null
                ? clubeRepository.findByApiExternalIdAndEsporteIgnoreCase(detail.id(), "FUTEBOL")
                : clubeRepository.findByNomeIgnoreCaseAndEsporteIgnoreCase(detail.name(), "FUTEBOL");

        Clube clube = existente.orElseGet(Clube::new);
        clube.setApiExternalId(detail.id());
        clube.setNome(detail.name().trim());
        clube.setLogoUrl(detail.logo());
        clube.setEsporte("FUTEBOL");
        clube.setPais(pais);
        clubeRepository.save(clube);
    }

    private Estadio obterOuCriarEstadio(String nome, String cidade, String pais) {
        String cidadeNorm = (cidade != null && !cidade.isBlank()) ? cidade.trim() : "Desconhecida";
        Optional<Estadio> existente = estadioRepository.findByNomeIgnoreCaseAndCidadeIgnoreCase(nome.trim(), cidadeNorm);
        if (existente.isPresent()) {
            return existente.get();
        }
        
        String termoBusca = nome + (cidade != null && !cidade.isBlank() ? ", " + cidade : "") + ", " + pais;
        Optional<Point> coordenadas = geocodingService.buscarCoordenadas(termoBusca);

        if (coordenadas.isEmpty() && cidade != null && !cidade.isBlank()) {
            coordenadas = geocodingService.buscarCoordenadas("Estádio, " + cidade + ", " + pais);
        }

        if (coordenadas.isEmpty() && cidade != null && !cidade.isBlank()) {
            coordenadas = geocodingService.buscarCoordenadas(cidade + ", " + pais);
        }

        if (coordenadas.isPresent()) {
            Estadio novo = Estadio.builder()
                    .nome(nome)
                    .cidade(cidade)
                    .pais(pais)
                    .localizacao(coordenadas.get())
                    .build();

            try { Thread.sleep(1100); } catch (InterruptedException ignored) {}

            return estadioRepository.save(novo);
        }

        return null;
    }
}