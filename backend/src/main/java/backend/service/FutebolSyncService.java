package backend.service;

import backend.model.Estadio;
import backend.model.Partida;
import backend.repository.EstadioRepository;
import backend.repository.PartidaRepository;
import org.locationtech.jts.geom.Point;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

@Service
public class FutebolSyncService {

    private final RestClient restClient;
    private final EstadioRepository estadioRepository;
    private final PartidaRepository partidaRepository;
    private final GeocodingService geocodingService;

    private record ApiFootballResponse(List<FixtureItem> response) {}
    private record FixtureItem(FixtureInfo fixture, LeagueInfo league, TeamsInfo teams) {}
    private record FixtureInfo(Long id, String date, VenueInfo venue) {}
    private record VenueInfo(String name, String city) {}
    private record LeagueInfo(Integer id, String name, String logo, String country) {}
    private record TeamsInfo(TeamDetail home, TeamDetail away) {}
    private record TeamDetail(String name, String logo) {}

    public FutebolSyncService(
            @Value("${api.football.url}") String apiUrl,
            @Value("${api.football.key}") String apiKey,
            EstadioRepository estadioRepository,
            PartidaRepository partidaRepository,
            GeocodingService geocodingService) {

        this.estadioRepository = estadioRepository;
        this.partidaRepository = partidaRepository;
        this.geocodingService = geocodingService;

        this.restClient = RestClient.builder()
                .baseUrl(apiUrl)
                .defaultHeader("x-apisports-key", apiKey)
                .build();
    }

    /**
     * Roda todo dia às 03h00 da manhã atualizando os jogos do dia e do dia seguinte
     * (incluindo Estaduais A1/A2/A3, Copa Paulista e divisões nacionais).
     */
    @Scheduled(cron = "0 0 3 * * *")
    public void sincronizarAgendado() {
        sincronizarProximosDias(2);
    }

    /**
     * Busca todos os jogos profissionais no Brasil nos próximos N dias via API-Football.
     */
    public int sincronizarProximosDias(int dias) {
        int partidasSalvas = 0;
        LocalDate hoje = LocalDate.now();

        for (int i = 0; i < dias; i++) {
            String dataConsulta = hoje.plusDays(i).toString();
            partidasSalvas += importarJogosPorData(dataConsulta);
        }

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
                if (item.league() == null || !"Brazil".equalsIgnoreCase(item.league().country())) {
                    continue;
                }

                // Filtra categorias de base para manter o foco no futebol profissional e estaduais
                String nomeLiga = item.league().name();
                if (nomeLiga != null && (nomeLiga.contains("U20") || nomeLiga.contains("U17") || nomeLiga.contains("Youth"))) {
                    continue;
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

    private Estadio obterOuCriarEstadio(String nome, String cidade, String pais) {
        Optional<Estadio> existente = estadioRepository.findByNomeIgnoreCase(nome);
        if (existente.isPresent()) {
            return existente.get();
        }

        // 1ª tentativa: Nome do estádio + cidade + Brasil
        String termoBusca = nome + (cidade != null && !cidade.isBlank() ? ", " + cidade : "") + ", " + pais;
        Optional<Point> coordenadas = geocodingService.buscarCoordenadas(termoBusca);

        // 2ª tentativa: Apenas "Estádio" + cidade (garante localização em estádios menores do interior)
        if (coordenadas.isEmpty() && cidade != null && !cidade.isBlank()) {
            coordenadas = geocodingService.buscarCoordenadas("Estádio, " + cidade + ", " + pais);
        }

        // 3ª tentativa: Centro da cidade do estádio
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