"use client";

import { useEffect, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export interface Partida {
  id: number;
  campeonato: string;
  campeonatoLogo: string | null;
  timeCasa: string;
  timeCasaLogo: string | null;
  timeVisitante: string;
  timeVisitanteLogo: string | null;
  dataHora: string;
  estadioNome: string;
  estadioCidade: string;
  latitude: number;
  longitude: number;
  distanciaKm: number;
}

interface MapaProps {
  centro: { lat: number; lon: number };
  raioKm: number;
  partidas: Partida[];
  partidaSelecionada: Partida | null;
  onSelecionarPartida: (partida: Partida) => void;
}

interface EstadioAgrupado {
  chave: string;
  estadioNome: string;
  estadioCidade: string;
  latitude: number;
  longitude: number;
  distanciaKm: number;
  partidas: Partida[];
}

function ControladorMapa({
  centro,
  partidaSelecionada,
}: {
  centro: { lat: number; lon: number };
  partidaSelecionada: Partida | null;
}) {
  const map = useMap();

  useEffect(() => {
    map.flyTo([centro.lat, centro.lon], 9, { duration: 1.1 });
  }, [centro, map]);

  useEffect(() => {
    if (partidaSelecionada) {
      map.flyTo([partidaSelecionada.latitude, partidaSelecionada.longitude], 13, {
        duration: 1.1,
      });
    }
  }, [partidaSelecionada, map]);

  return null;
}

const iconeUsuario = L.divIcon({
  className: "",
  html: `<div style="background-color: #2563eb; width: 16px; height: 16px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 10px rgba(37,99,235,0.65);"></div>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

function criarIconeEstadio(quantidadeJogos: number, selecionado: boolean) {
  const corFundo = selecionado ? "#0f172a" : "#16a34a";
  const escala = selecionado ? "transform: scale(1.15);" : "";
  const badge =
    quantidadeJogos > 1
      ? `<span style="position: absolute; top: -6px; right: -6px; background: #ef4444; color: white; font-size: 10px; font-weight: 800; width: 18px; height: 18px; border-radius: 50%; display: flex; align-items: center; justify-content: center; border: 2px solid white;">${quantidadeJogos}</span>`
      : "";

  return L.divIcon({
    className: "",
    html: `<div style="position: relative; background-color: ${corFundo}; color: white; width: 34px; height: 34px; border-radius: 50%; display: flex; align-items: center; justify-content: center; border: 2.5px solid white; box-shadow: 0 4px 10px rgba(0,0,0,0.3); font-size: 15px; transition: all 0.2s; ${escala}">⚽${badge}</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });
}

export default function MapaEstadios({
  centro,
  raioKm,
  partidas,
  partidaSelecionada,
  onSelecionarPartida,
}: MapaProps) {
  // Agrupa partidas no mesmo estádio para evitar pinos sobrepostos
  const estadiosAgrupados = useMemo(() => {
    const mapa = new Map<string, EstadioAgrupado>();

    partidas.forEach((p) => {
      const chave = `${p.latitude.toFixed(4)}_${p.longitude.toFixed(4)}`;
      if (!mapa.has(chave)) {
        mapa.set(chave, {
          chave,
          estadioNome: p.estadioNome,
          estadioCidade: p.estadioCidade,
          latitude: p.latitude,
          longitude: p.longitude,
          distanciaKm: p.distanciaKm,
          partidas: [],
        });
      }
      mapa.get(chave)!.partidas.push(p);
    });

    return Array.from(mapa.values());
  }, [partidas]);

  const formatarData = (isoString: string) => {
    const data = new Date(isoString);
    return data.toLocaleDateString("pt-BR", {
      weekday: "short",
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <MapContainer
      center={[centro.lat, centro.lon]}
      zoom={9}
      className="h-full w-full z-0"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <ControladorMapa centro={centro} partidaSelecionada={partidaSelecionada} />

      <Circle
        center={[centro.lat, centro.lon]}
        radius={raioKm * 1000}
        pathOptions={{
          color: "#16a34a",
          fillColor: "#22c55e",
          fillOpacity: 0.08,
          weight: 2,
          dashArray: "6, 6",
        }}
      />

      <Marker position={[centro.lat, centro.lon]} icon={iconeUsuario}>
        <Popup>
          <div className="text-xs font-semibold text-slate-700">
            📍 Ponto de partida da busca
          </div>
        </Popup>
      </Marker>

      {estadiosAgrupados.map((grupo) => {
        const estaSelecionado = grupo.partidas.some(
          (p) => p.id === partidaSelecionada?.id
        );

        return (
          <Marker
            key={grupo.chave}
            position={[grupo.latitude, grupo.longitude]}
            icon={criarIconeEstadio(grupo.partidas.length, estaSelecionado)}
            eventHandlers={{
              click: () => onSelecionarPartida(grupo.partidas[0]),
            }}
          >
            <Popup>
              <div className="min-w-[220px] max-w-[260px] p-1">
                <div className="border-b border-slate-200 pb-1.5 mb-2">
                  <p className="font-bold text-slate-800 text-xs leading-tight">
                    🏟️ {grupo.estadioNome}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {grupo.estadioCidade} • a {Math.round(grupo.distanciaKm)} km
                  </p>
                </div>

                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {grupo.partidas.map((p) => (
                    <div
                      key={p.id}
                      onClick={() => onSelecionarPartida(p)}
                      className="p-1.5 rounded bg-slate-50 hover:bg-emerald-50 cursor-pointer border border-slate-100 transition"
                    >
                      <div className="text-[10px] font-bold uppercase text-emerald-700">
                        {p.campeonato}
                      </div>
                      <div className="font-bold text-slate-900 text-xs mt-0.5">
                        {p.timeCasa} x {p.timeVisitante}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        📅 {formatarData(p.dataHora)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}