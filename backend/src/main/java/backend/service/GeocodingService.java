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
    // SRID 4326 é o padrão mundial de GPS (WGS84)
    private final GeometryFactory geometryFactory = new GeometryFactory(new PrecisionModel(), 4326);

    // Record interno para mapear apenas lat e lon do JSON do OpenStreetMap
    private record NominatimResponse(String lat, String lon) {}

    public GeocodingService() {
        // O OpenStreetMap exige um User-Agent identificando a aplicação
        this.restClient = RestClient.builder()
                .baseUrl("https://nominatim.openstreetmap.org")
                .defaultHeader("User-Agent", "RadarFutebolApp/1.0 (contato@radarfutebol.com.br)")
                .build();
    }

    /**
     * Busca as coordenadas (Point com X=Longitude, Y=Latitude) de um endereço, estádio ou cidade.
     */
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

                // ATENÇÃO: No padrão PostGIS/JTS, Coordinate recebe (Longitude, Latitude) -> (X, Y)
                Point ponto = geometryFactory.createPoint(new Coordinate(lon, lat));
                return Optional.of(ponto);
            }
        } catch (Exception e) {
            System.err.println("Erro ao buscar coordenadas para '" + consulta + "': " + e.getMessage());
        }
        return Optional.empty();
    }
}