"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export interface Partida {
  id: number;
  campeonato: string;
  campeonatoLogo?: string;
  timeCasa: string;
  timeCasaLogo?: string;
  timeVisitante: string;
  timeVisitanteLogo?: string;
  estadio?: string;
  cidadeEstadio?: string;
  estadioNome?: string;
  estadioCidade?: string;
  dataHora: string;
  latitude: number;
  longitude: number;
  distanciaKm: number;
}

interface MapaEstadiosProps {
  centro: { lat: number; lon: number };
  raioKm: number;
  partidas: Partida[];
  partidaSelecionada: Partida | null;
  onSelecionarPartida: (p: Partida) => void;
}

export default function MapaEstadios({
  centro,
  raioKm,
  partidas,
  partidaSelecionada,
  onSelecionarPartida,
}: MapaEstadiosProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const camadaDinamicaRef = useRef<L.LayerGroup | null>(null);

  // 1. Inicializa o mapa Leaflet uma única vez
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const mapa = L.map(containerRef.current, {
      center: [centro.lat, centro.lon],
      zoom: 9,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 18,
    }).addTo(mapa);

    const camada = L.layerGroup().addTo(mapa);
    mapRef.current = mapa;
    camadaDinamicaRef.current = camada;

    return () => {
      mapa.remove();
      mapRef.current = null;
      camadaDinamicaRef.current = null;
    };
  }, []);

  // 2. Atualiza centro, círculo do raio e marcadores sempre que os dados mudam
  useEffect(() => {
    const mapa = mapRef.current;
    const camada = camadaDinamicaRef.current;
    if (!mapa || !camada) return;

    camada.clearLayers();
    const marcadoresPorId = new Map<number, L.Marker>();

    // Ponto central da busca
    const iconeCentro = L.divIcon({
      className: "",
      html: `<div style="
        width: 14px;
        height: 14px;
        background: #2563eb;
        border: 3px solid #ffffff;
        border-radius: 9999px;
        box-shadow: 0 2px 6px rgba(0,0,0,0.35);
      "></div>`,
      iconSize: [14, 14],
      iconAnchor: [7, 7],
    });

    L.marker([centro.lat, centro.lon], { icon: iconeCentro })
      .bindPopup("<strong>Centro da busca</strong>")
      .addTo(camada);

    // Círculo tracejado do raio em km
    const circuloRaio = L.circle([centro.lat, centro.lon], {
      radius: raioKm * 1000,
      color: "#059669",
      weight: 2,
      dashArray: "6, 6",
      fillColor: "#10b981",
      fillOpacity: 0.08,
    }).addTo(camada);

    // Marcadores das partidas
    partidas.forEach((partida) => {
      const nomeEstadio = partida.estadio || partida.estadioNome || "Estádio a definir";
      const cidadeEstadio = partida.cidadeEstadio || partida.estadioCidade || "";
      const localTexto = cidadeEstadio ? `${nomeEstadio} (${cidadeEstadio})` : nomeEstadio;
      const selecionada = partidaSelecionada?.id === partida.id;
      const escudo = partida.timeCasaLogo || partida.campeonatoLogo || "";

      const iconeJogo = L.divIcon({
        className: "",
        html: `<div style="
          width: ${selecionada ? "42px" : "34px"};
          height: ${selecionada ? "42px" : "34px"};
          background: ${selecionada ? "#059669" : "#ffffff"};
          border: 3px solid ${selecionada ? "#064e3b" : "#10b981"};
          border-radius: 9999px;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 4px 10px rgba(0,0,0,0.28);
          transition: all 0.15s ease;
        ">
          ${
            escudo
              ? `<img src="${escudo}" style="width: 22px; height: 22px; object-fit: contain;" />`
              : `<span style="font-size: 14px;">⚽</span>`
          }
        </div>`,
        iconSize: selecionada ? [42, 42] : [34, 34],
        iconAnchor: selecionada ? [21, 21] : [17, 17],
      });

      const dataFormatada = new Date(partida.dataHora).toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });

      const marcador = L.marker([partida.latitude, partida.longitude], {
        icon: iconeJogo,
      })
        .bindPopup(
          `<div style="font-family: sans-serif; min-width: 170px;">
            <div style="font-size: 11px; color: #059669; font-weight: 700;">${partida.campeonato}</div>
            <div style="font-size: 13px; font-weight: 700; margin: 4px 0;">
              ${partida.timeCasa} x ${partida.timeVisitante}
            </div>
            <div style="font-size: 11px; color: #475569;">
              📍 ${partida.estadioNome} (${Math.round(partida.distanciaKm)} km)
            </div>
            <div style="font-size: 11px; color: #475569; margin-top: 2px;">
              🗓️ ${dataFormatada}
            </div>
          </div>`
        )
        .on("click", () => onSelecionarPartida(partida))
        .addTo(camada);

      marcadoresPorId.set(partida.id, marcador);
    });

    // Ajusta o enquadramento do mapa
    if (partidaSelecionada) {
      mapa.flyTo([partidaSelecionada.latitude, partidaSelecionada.longitude], 13, {
        duration: 0.7,
      });
      const marcadorAtivo = marcadoresPorId.get(partidaSelecionada.id);
      if (marcadorAtivo) {
        marcadorAtivo.openPopup();
      }
    } else {
      mapa.fitBounds(circuloRaio.getBounds(), { padding: [24, 24] });
    }
  }, [centro, raioKm, partidas, partidaSelecionada, onSelecionarPartida]);

  return <div ref={containerRef} className="h-full w-full z-0" />;
}