"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import {
  MapPin,
  Search,
  Calendar,
  Navigation,
  Trophy,
  LocateFixed,
  Loader2,
  ArrowUpDown,
  X,
} from "lucide-react";
import type { Partida } from "../components/MapaEstadios";

const MapaEstadios = dynamic(() => import("../components/MapaEstadios"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full flex items-center justify-center bg-slate-100 text-slate-500">
      <Loader2 className="w-6 h-6 animate-spin mr-2 text-emerald-600" />
      Carregando mapa interativo...
    </div>
  ),
});

interface MunicipioIBGE {
  nomeCompleto: string;
}

export default function Home() {
  const [cidadeInput, setCidadeInput] = useState("Americana, SP");
  const [municipios, setMunicipios] = useState<MunicipioIBGE[]>([]);
  const [mostrarSugestoes, setMostrarSugestoes] = useState(false);
  const buscaRef = useRef<HTMLDivElement>(null);

  const [raioKm, setRaioKm] = useState(150);
  const [diasFiltro, setDiasFiltro] = useState(7);
  const [campeonatoSelecionado, setCampeonatoSelecionado] = useState<string>("TODOS");
  const [ordenacao, setOrdenacao] = useState<"distancia" | "data">("distancia");

  const [centroMapa, setCentroMapa] = useState({ lat: -22.7392, lon: -47.3315 });
  const [partidas, setPartidas] = useState<Partida[]>([]);
  const [partidaSelecionada, setPartidaSelecionada] = useState<Partida | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Carrega a lista oficial de municípios brasileiros do IBGE uma única vez para autocomplete instantâneo
  useEffect(() => {
    fetch("https://servicodados.ibge.gov.br/api/v1/localidades/municipios?orderBy=nome")
      .then((res) => res.json())
      .then((dados) => {
        const formatados: MunicipioIBGE[] = dados
          .map((m: any) => {
            const uf = m?.microrregiao?.mesorregiao?.UF?.sigla;
            return uf ? { nomeCompleto: `${m.name || m.nome}, ${uf}` } : null;
          })
          .filter(Boolean);
        setMunicipios(formatados);
      })
      .catch(() => {
        // Silencioso caso falhe; o usuário ainda pode digitar livremente
      });
  }, []);

  // Fecha o dropdown de sugestões ao clicar fora
  useEffect(() => {
    const handleClickFora = (e: MouseEvent) => {
      if (buscaRef.current && !buscaRef.current.contains(e.target as Node)) {
        setMostrarSugestoes(false);
      }
    };
    document.addEventListener("mousedown", handleClickFora);
    return () => document.removeEventListener("mousedown", handleClickFora);
  }, []);

  // Filtra as sugestões de cidade conforme o usuário digita
  const sugestoesCidades = useMemo(() => {
    const termo = cidadeInput.trim().toLowerCase();
    if (termo.length < 2 || municipios.length === 0) return [];
    return municipios
      .filter((m) => m.nomeCompleto.toLowerCase().includes(termo))
      .slice(0, 6);
  }, [cidadeInput, municipios]);

  const buscarPartidas = async (params: {
    cidade?: string;
    lat?: number;
    lon?: number;
    raio?: number;
    dias?: number;
  }) => {
    setCarregando(true);
    setErro(null);
    setMostrarSugestoes(false);

    const raioBusca = params.raio ?? raioKm;
    const diasBusca = params.dias ?? diasFiltro;

    try {
      const query = new URLSearchParams({
        raioKm: raioBusca.toString(),
        dias: diasBusca.toString(),
      });

      if (params.lat !== undefined && params.lon !== undefined) {
        query.append("lat", params.lat.toString());
        query.append("lon", params.lon.toString());
      } else if (params.cidade) {
        query.append("cidade", params.cidade);
      }

      const res = await fetch(`http://localhost:8080/api/partidas/proximas?${query.toString()}`);
      const data = await res.json();

      if (!res.ok) {
        setErro(data.erro || "Não foi possível buscar os jogos para essa localização.");
        setPartidas([]);
        return;
      }

      setCentroMapa(data.centroBusca);
      setPartidas(data.partidas);
      setPartidaSelecionada(null);
      setCampeonatoSelecionado("TODOS");
    } catch {
      setErro("Não foi possível conectar ao servidor. Verifique se o Back-end está ativo.");
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    buscarPartidas({ cidade: cidadeInput });
  }, []);

  const usarMinhaLocalizacao = () => {
    if (!navigator.geolocation) {
      setErro("Seu navegador não suporta geolocalização.");
      return;
    }

    setCarregando(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setCidadeInput("Minha localização atual");
        buscarPartidas({ lat: latitude, lon: longitude });
      },
      () => {
        setCarregando(false);
        setErro("Permissão de localização negada. Digite o nome de uma cidade.");
      }
    );
  };

  const handleBuscarSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cidadeInput.trim()) return;
    buscarPartidas({ cidade: cidadeInput });
  };

  const handleMudarRaio = (novoRaio: number) => {
    setRaioKm(novoRaio);
    if (cidadeInput === "Minha localização atual") {
      buscarPartidas({ lat: centroMapa.lat, lon: centroMapa.lon, raio: novoRaio });
    } else {
      buscarPartidas({ cidade: cidadeInput, raio: novoRaio });
    }
  };

  const handleMudarDias = (novosDias: number) => {
    setDiasFiltro(novosDias);
    if (cidadeInput === "Minha localização atual") {
      buscarPartidas({ lat: centroMapa.lat, lon: centroMapa.lon, dias: novosDias });
    } else {
      buscarPartidas({ cidade: cidadeInput, dias: novosDias });
    }
  };

  // Lista dinâmica de campeonatos encontrados no raio atual
  const campeonatosDisponiveis = useMemo(() => {
    const contagem = new Map<string, number>();
    partidas.forEach((p) => {
      contagem.set(p.campeonato, (contagem.get(p.campeonato) || 0) + 1);
    });
    return Array.from(contagem.entries());
  }, [partidas]);

  // Aplica filtro de campeonato + ordenação escolhida pelo usuário
  const partidasExibidas = useMemo(() => {
    const filtradas =
      campeonatoSelecionado === "TODOS"
        ? [...partidas]
        : partidas.filter((p) => p.campeonato === campeonatoSelecionado);

    return filtradas.sort((a, b) => {
      if (ordenacao === "distancia") {
        return a.distanciaKm - b.distanciaKm;
      }
      return new Date(a.dataHora).getTime() - new Date(b.dataHora).getTime();
    });
  }, [partidas, campeonatoSelecionado, ordenacao]);

  const formatarDataHora = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString("pt-BR", {
      weekday: "short",
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const gerarLinkGoogleCalendar = (p: Partida) => {
    const inicio = new Date(p.dataHora);
    const fim = new Date(inicio.getTime() + 2 * 60 * 60 * 1000);
    const formatGCal = (date: Date) =>
      date.toISOString().replace(/-|:|\.\d\d\d/g, "");

    const titulo = encodeURIComponent(`${p.timeCasa} x ${p.timeVisitante} (${p.campeonato})`);
    const local = encodeURIComponent(`${p.estadioNome}, ${p.estadioCidade}`);
    const detalhes = encodeURIComponent(`Partida encontrada via Radar Futebol.`);

    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${titulo}&dates=${formatGCal(inicio)}/${formatGCal(fim)}&details=${detalhes}&location=${local}`;
  };

  return (
    <div className="flex flex-col h-screen bg-slate-50 text-slate-900">
      {/* HEADER E BARRA DE FILTROS */}
      <header className="bg-white border-b border-slate-200 px-4 lg:px-6 py-3 shadow-sm z-20">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          {/* Logo */}
          <div className="flex items-center gap-2.5">
            <div className="bg-emerald-600 text-white p-2 rounded-xl shadow-sm">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-slate-900 leading-none">
                Radar Futebol
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Partidas próximas a você em tempo real
              </p>
            </div>
          </div>

          {/* Busca com Autocomplete + GPS */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div ref={buscaRef} className="relative flex-1 sm:flex-initial">
              <form
                onSubmit={handleBuscarSubmit}
                className="flex items-center bg-slate-100 rounded-xl px-3 py-1.5 border border-slate-200 focus-within:border-emerald-500 focus-within:bg-white transition"
              >
                <MapPin className="w-4 h-4 text-emerald-600 mr-2 shrink-0" />
                <input
                  type="text"
                  value={cidadeInput}
                  onFocus={() => setMostrarSugestoes(true)}
                  onChange={(e) => {
                    setCidadeInput(e.target.value);
                    setMostrarSugestoes(true);
                  }}
                  placeholder="Digite sua cidade..."
                  className="bg-transparent text-sm outline-none w-44 sm:w-52 text-slate-800 placeholder:text-slate-400"
                />
                {cidadeInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setCidadeInput("");
                      setMostrarSugestoes(false);
                    }}
                    className="text-slate-400 hover:text-slate-600 mr-1.5"
                    title="Limpar"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition cursor-pointer"
                >
                  Buscar
                </button>
              </form>

              {/* Dropdown de Autocomplete IBGE */}
              {mostrarSugestoes && sugestoesCidades.length > 0 && (
                <ul className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-50">
                  {sugestoesCidades.map((sug) => (
                    <li key={sug.nomeCompleto}>
                      <button
                        type="button"
                        onClick={() => {
                          setCidadeInput(sug.nomeCompleto);
                          buscarPartidas({ cidade: sug.nomeCompleto });
                        }}
                        className="w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 flex items-center gap-2 transition cursor-pointer"
                      >
                        <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        {sug.nomeCompleto}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <button
              onClick={usarMinhaLocalizacao}
              title="Usar minha localização atual"
              className="flex items-center gap-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold px-3 py-2 rounded-xl transition cursor-pointer"
            >
              <LocateFixed className="w-4 h-4 text-blue-600" />
              <span className="hidden sm:inline">Perto de mim</span>
            </button>

            {/* Slider de Raio */}
            <div className="flex items-center gap-2 bg-slate-100 px-3 py-1.5 rounded-xl border border-slate-200">
              <span className="text-xs font-medium text-slate-600">Raio:</span>
              <input
                type="range"
                min={20}
                max={400}
                step={10}
                value={raioKm}
                onChange={(e) => handleMudarRaio(Number(e.target.value))}
                className="w-20 accent-emerald-600 cursor-pointer"
              />
              <span className="text-xs font-bold text-emerald-700 w-12 text-right">
                {raioKm} km
              </span>
            </div>

            {/* Filtro Rápido de Dias */}
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
              {[
                { label: "Hoje", dias: 1 },
                { label: "3 dias", dias: 3 },
                { label: "7 dias", dias: 7 },
                { label: "15 dias", dias: 15 },
                { label: "30 dias", dias: 30 },
              ].map((opcao) => (
                <button
                  key={opcao.dias}
                  onClick={() => handleMudarDias(opcao.dias)}
                  className={`text-xs font-semibold px-2.5 py-1 rounded-lg transition cursor-pointer ${
                    diasFiltro === opcao.dias
                      ? "bg-white text-emerald-700 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {opcao.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* CORPO PRINCIPAL: LISTA À ESQUERDA + MAPA À DIREITA */}
      <main className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* PAINEL LATERAL DE JOGOS */}
        <section className="w-full lg:w-[430px] xl:w-[460px] bg-white border-r border-slate-200 flex flex-col h-1/2 lg:h-full z-10">
          {/* Cabeçalho da Lista com Ordenação */}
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
                onChange={(e) => setOrdenacao(e.target.value as "distancia" | "data")}
                className="text-xs font-semibold text-slate-600 bg-transparent outline-none cursor-pointer hover:text-emerald-700"
              >
                <option value="distancia">Mais próximos</option>
                <option value="data">Mais cedo</option>
              </select>
            </div>
          </div>

          {/* Barra de Chips por Campeonato (aparece quando há jogos) */}
          {campeonatosDisponiveis.length > 0 && (
            <div className="px-4 py-2 border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-white">
              <button
                onClick={() => setCampeonatoSelecionado("TODOS")}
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
                  onClick={() => setCampeonatoSelecionado(nomeCamp)}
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

          {/* Lista de Cards */}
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
                  Tente ampliar a distância de busca para encontrar partidas nas cidades vizinhas.
                </p>
                {raioKm < 400 && (
                  <button
                    onClick={() => handleMudarRaio(Math.min(400, raioKm + 100))}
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
                  onClick={() => setPartidaSelecionada(partida)}
                  className={`p-4 rounded-2xl border transition cursor-pointer ${
                    selecionada
                      ? "border-emerald-500 bg-emerald-50/40 shadow-md"
                      : "border-slate-200 bg-white hover:border-emerald-300 hover:shadow-sm"
                  }`}
                >
                  {/* Campeonato + Badge de Distância */}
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

                  {/* Times */}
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

                    <span className="text-xs font-extrabold text-slate-400 px-1">
                      VS
                    </span>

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

                  {/* Estádio e Data/Hora */}
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-col gap-1 text-xs text-slate-500">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">
                        {partida.estadioNome} ({partida.estadioCidade})
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="capitalize">
                        {formatarDataHora(partida.dataHora)}
                      </span>
                    </div>
                  </div>

                  {/* Botões de Ação */}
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

        {/* MAPA INTERATIVO */}
        <section className="flex-1 h-1/2 lg:h-full relative">
          <MapaEstadios
            centro={centroMapa}
            raioKm={raioKm}
            partidas={partidasExibidas}
            partidaSelecionada={partidaSelecionada}
            onSelecionarPartida={(p) => setPartidaSelecionada(p)}
          />
        </section>
      </main>
    </div>
  );
}