"use client";

import { useMemo } from "react";
import { MapPin, Search, Calendar, Navigation, ArrowUpDown } from "lucide-react";
import type { Partida } from "./MapaEstadios";

interface ListaPartidasProps {
  partidas: Partida[];
  carregando: boolean;
  erro: string | null;
  raioKm: number;
  onAmpliarRaio: (novoRaio: number) => void;
  partidaSelecionada: Partida | null;
  onSelecionarPartida: (p: Partida) => void;
  ordenacao: "distancia" | "data";
  onMudarOrdenacao: (ord: "distancia" | "data") => void;
  campeonatoSelecionado: string;
  onMudarCampeonato: (camp: string) => void;
}

export default function ListaPartidas({
  partidas,
  carregando,
  erro,
  raioKm,
  onAmpliarRaio,
  partidaSelecionada,
  onSelecionarPartida,
  ordenacao,
  onMudarOrdenacao,
  campeonatoSelecionado,
  onMudarCampeonato,
}: ListaPartidasProps) {
  const campeonatosDisponiveis = useMemo(() => {
    const contagem = new Map<string, number>();
    partidas.forEach((p) => {
      contagem.set(p.campeonato, (contagem.get(p.campeonato) || 0) + 1);
    });
    return Array.from(contagem.entries());
  }, [partidas]);

  const partidasExibidas = useMemo(() => {
    const filtradas =
      campeonatoSelecionado === "TODOS"
        ? [...partidas]
        : partidas.filter((p) => p.campeonato === campeonatoSelecionado);

    return filtradas.sort((a, b) =>
      ordenacao === "distancia"
        ? a.distanciaKm - b.distanciaKm
        : new Date(a.dataHora).getTime() - new Date(b.dataHora).getTime()
    );
  }, [partidas, campeonatoSelecionado, ordenacao]);

  const formatarDataHora = (iso: string) =>
    new Date(iso).toLocaleDateString("pt-BR", {
      weekday: "short",
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });

  const obterLocalPartida = (p: any) => {
    const nome =
      p.estadioNome ||
      p.nomeEstadio ||
      p.estadio?.nome ||
      (typeof p.estadio === "string" ? p.estadio : "") ||
      "Estádio a definir";

    const cidade =
      p.estadioCidade ||
      p.cidadeEstadio ||
      p.estadio?.cidade ||
      p.cidade ||
      "";

    return cidade ? `${nome} (${cidade})` : nome;
  };

  const gerarLinkGoogleCalendar = (p: Partida) => {
    const inicio = new Date(p.dataHora);
    const fim = new Date(inicio.getTime() + 2 * 60 * 60 * 1000);
    const formatGCal = (d: Date) => d.toISOString().replace(/-|:|\.\d\d\d/g, "");
    const titulo = encodeURIComponent(`${p.timeCasa} x ${p.timeVisitante} (${p.campeonato})`);
    const local = encodeURIComponent(obterLocalPartida(p));
    const detalhes = encodeURIComponent("Partida encontrada via SpoRadar.");
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${titulo}&dates=${formatGCal(inicio)}/${formatGCal(fim)}&details=${detalhes}&location=${local}`;
  };

  return (
    <section className="w-full lg:w-[430px] xl:w-[460px] bg-white border-r border-slate-200 flex flex-col h-1/2 lg:h-full z-10">
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
          {carregando
            ? "Buscando jogos..."
            : `${partidasExibidas.length} ${
                partidasExibidas.length === 1 ? "jogo encontrado" : "jogos encontrados"
              }`}
        </span>

        <div className="flex items-center gap-1.5">
          <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
          <select
            value={ordenacao}
            onChange={(e) => onMudarOrdenacao(e.target.value as "distancia" | "data")}
            className="text-xs font-semibold text-slate-600 bg-transparent outline-none cursor-pointer hover:text-emerald-700"
          >
            <option value="distancia">Mais próximos</option>
            <option value="data">Mais cedo</option>
          </select>
        </div>
      </div>

      {campeonatosDisponiveis.length > 0 && (
        <div className="px-4 py-2 border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-white">
          <button
            onClick={() => onMudarCampeonato("TODOS")}
            className={`text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0 transition cursor-pointer ${
              campeonatoSelecionado === "TODOS"
                ? "bg-emerald-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Todos ({partidas.length})
          </button>

          {campeonatosDisponiveis.map(([nomeCamp, qtd]) => (
            <button
              key={nomeCamp}
              onClick={() => onMudarCampeonato(nomeCamp)}
              className={`text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0 transition cursor-pointer ${
                campeonatoSelecionado === nomeCamp
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {nomeCamp} ({qtd})
            </button>
          ))}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {erro && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-3 rounded-xl">
            {erro}
          </div>
        )}

        {!carregando && !erro && partidasExibidas.length === 0 && (
          <div className="text-center py-10 px-4">
            <div className="bg-slate-100 w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-3">
              <Search className="w-5 h-5 text-slate-400" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">
              Nenhum jogo encontrado nesse raio
            </h3>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Amplie a distância para encontrar partidas nas cidades vizinhas.
            </p>
            {raioKm < 400 && (
              <button
                onClick={() => onAmpliarRaio(Math.min(400, raioKm + 100))}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2 rounded-xl transition cursor-pointer"
              >
                Ampliar raio para {Math.min(400, raioKm + 100)} km
              </button>
            )}
          </div>
        )}

        {partidasExibidas.map((partida) => {
          const selecionada = partidaSelecionada?.id === partida.id;
          return (
            <div
              key={partida.id}
              onClick={() => onSelecionarPartida(partida)}
              className={`p-4 rounded-2xl border transition cursor-pointer ${
                selecionada
                  ? "border-emerald-500 bg-emerald-50/40 shadow-md"
                  : "border-slate-200 bg-white hover:border-emerald-300 hover:shadow-sm"
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-1.5 overflow-hidden">
                  {partida.campeonatoLogo && (
                    <img
                      src={partida.campeonatoLogo}
                      alt={partida.campeonato}
                      className="w-4 h-4 object-contain shrink-0"
                    />
                  )}
                  <span className="text-[11px] font-bold text-slate-600 truncate">
                    {partida.campeonato}
                  </span>
                </div>
                <span className="bg-emerald-100 text-emerald-800 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full shrink-0">
                  📍 {Math.round(partida.distanciaKm)} km
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 my-2">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  {partida.timeCasaLogo && (
                    <img
                      src={partida.timeCasaLogo}
                      alt={partida.timeCasa}
                      className="w-7 h-7 object-contain shrink-0"
                    />
                  )}
                  <span className="text-sm font-bold text-slate-900 truncate">
                    {partida.timeCasa}
                  </span>
                </div>

                <span className="text-xs font-extrabold text-slate-400 px-1">VS</span>

                <div className="flex items-center justify-end gap-2 flex-1 min-w-0">
                  <span className="text-sm font-bold text-slate-900 truncate text-right">
                    {partida.timeVisitante}
                  </span>
                  {partida.timeVisitanteLogo && (
                    <img
                      src={partida.timeVisitanteLogo}
                      alt={partida.timeVisitante}
                      className="w-7 h-7 object-contain shrink-0"
                    />
                  )}
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-col gap-1 text-xs text-slate-500">
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{obterLocalPartida(partida)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="capitalize">{formatarDataHora(partida.dataHora)}</span>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2">
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${partida.latitude},${partida.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="flex-1 flex items-center justify-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold py-2 rounded-xl transition"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  Como chegar
                </a>

                <a
                  href={gerarLinkGoogleCalendar(partida)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="flex-1 flex items-center justify-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold py-2 rounded-xl transition"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  Salvar na Agenda
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}