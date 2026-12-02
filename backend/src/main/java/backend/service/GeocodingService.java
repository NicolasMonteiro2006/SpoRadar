package backend.service;

import org.locationtech.jts.geom.Coordinate;
import org.locationtech.jts.geom.GeometryFactory;
import org.locationtech.jts.geom.Point;
import org.locationtech.jts.geom.PrecisionModel;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.Optional;

@Service
public class GeocodingService {

    private final RestClient restClient;
    private final GeometryFactory geometryFactory = new GeometryFactory(new PrecisionModel(), 4326);

    public GeocodingService() {
        this.restClient = RestClient.builder()
                .baseUrl("https://nominatim.openstreetmap.org")
                .defaultHeader("User-Agent", "SpoRadar/1.0 (contato@sporadar.app)")
                .defaultHeader("Accept", "application/json")
                .build();
    }

    public Optional<Point> buscarCoordenadas(String consulta) {
        try {
            NominatimResponse[] resultados = restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/search")
                            .queryParam("q", consulta)
                            .queryParam("format", "json")
                            .queryParam("limit", 1)
                            .build())
                    .retrieve()
                    .body(NominatimResponse[].class);

            if (resultados != null && resultados.length > 0) {
                double lat = Double.parseDouble(resultados[0].lat());
                double lon = Double.parseDouble(resultados[0].lon());
                return Optional.of(geometryFactory.createPoint(new Coordinate(lon, lat)));
            }
        } catch (Exception e) {
            System.err.println("Erro ao buscar coordenadas para '" + consulta + "': " + e.getMessage());
        }
        return Optional.empty();
    }

    public record NominatimResponse(String lat, String lon, String display_name) {}
}