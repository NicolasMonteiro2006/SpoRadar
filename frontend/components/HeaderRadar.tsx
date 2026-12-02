"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { MapPin, Trophy, LocateFixed, X, User, LogOut } from "lucide-react";
import { UsuarioLogado } from "@/types";

interface MunicipioIBGE {
  nomeCompleto: string;
}

interface HeaderRadarProps {
  cidadeInput: string;
  setCidadeInput: (v: string) => void;
  raioKm: number;
  onMudarRaio: (novoRaio: number) => void;
  diasFiltro: number;
  onMudarDias: (novosDias: number) => void;
  onBuscarCidade: (cidade: string) => void;
  onUsarMinhaLocalizacao: () => void;
  usuario: UsuarioLogado;
  onAbrirPerfil: () => void;
  onLogout: () => void;
}

export default function HeaderRadar({
  cidadeInput,
  setCidadeInput,
  raioKm,
  onMudarRaio,
  diasFiltro,
  onMudarDias,
  onBuscarCidade,
  onUsarMinhaLocalizacao,
  usuario,
  onAbrirPerfil,
  onLogout,
}: HeaderRadarProps) {
  const [municipios, setMunicipios] = useState<MunicipioIBGE[]>([]);
  const [mostrarSugestoes, setMostrarSugestoes] = useState(false);
  const buscaRef = useRef<HTMLDivElement>(null);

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
      .catch(() => {});
  }, []);

  useEffect(() => {
    const handleClickFora = (e: MouseEvent) => {
      if (buscaRef.current && !buscaRef.current.contains(e.target as Node)) {
        setMostrarSugestoes(false);
      }
    };
    document.addEventListener("mousedown", handleClickFora);
    return () => document.removeEventListener("mousedown", handleClickFora);
  }, []);

  const sugestoesCidades = useMemo(() => {
    const termo = cidadeInput.trim().toLowerCase();
    if (termo.length < 2 || municipios.length === 0) return [];
    return municipios
      .filter((m) => m.nomeCompleto.toLowerCase().includes(termo))
      .slice(0, 6);
  }, [cidadeInput, municipios]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cidadeInput.trim()) return;
    setMostrarSugestoes(false);
    onBuscarCidade(cidadeInput);
  };

  const BotaoPerfil = () => (
    <button
      onClick={onAbrirPerfil}
      className="flex items-center gap-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800 whitespace-nowrap transition cursor-pointer"
    >
      {usuario.fotoPerfil ? (
        <img
          src={usuario.fotoPerfil}
          alt={usuario.nome}
          className="w-5 h-5 rounded-full object-cover"
        />
      ) : (
        <User className="w-3.5 h-3.5 text-emerald-600" />
      )}
      {usuario.nome.split(" ")[0]}
    </button>
  );

  return (
    <header className="bg-white border-b border-slate-200 px-4 lg:px-6 py-3 shadow-sm z-20">
      <div className="max-w-[1600px] mx-auto flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
        <div className="flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="bg-emerald-600 text-white p-2 rounded-xl shadow-sm shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-slate-900 leading-none">
                SpoRadar
              </h1>
              <p className="text-xs text-slate-500 mt-0.5 whitespace-nowrap">
                Partidas próximas a você
              </p>
            </div>
          </div>

          <div className="flex xl:hidden items-center gap-2 shrink-0">
            <BotaoPerfil />
            <button
              onClick={onLogout}
              title="Sair"
              className="rounded-xl bg-slate-100 hover:bg-red-50 border border-slate-200 p-2 text-slate-600 hover:text-red-600 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div ref={buscaRef} className="relative flex-1 sm:flex-initial">
            <form
              onSubmit={handleSubmit}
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
                className="bg-transparent text-sm outline-none w-40 sm:w-48 text-slate-800 placeholder:text-slate-400"
              />
              {cidadeInput && (
                <button
                  type="button"
                  onClick={() => {
                    setCidadeInput("");
                    setMostrarSugestoes(false);
                  }}
                  className="text-slate-400 hover:text-slate-600 mr-1.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="submit"
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition cursor-pointer shrink-0"
              >
                Buscar
              </button>
            </form>

            {mostrarSugestoes && sugestoesCidades.length > 0 && (
              <ul className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-50">
                {sugestoesCidades.map((sug) => (
                  <li key={sug.nomeCompleto}>
                    <button
                      type="button"
                      onClick={() => {
                        setCidadeInput(sug.nomeCompleto);
                        setMostrarSugestoes(false);
                        onBuscarCidade(sug.nomeCompleto);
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
            onClick={onUsarMinhaLocalizacao}
            className="flex items-center gap-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold px-3 py-2 rounded-xl whitespace-nowrap transition cursor-pointer"
          >
            <LocateFixed className="w-4 h-4 text-blue-600 shrink-0" />
            <span className="hidden sm:inline">Perto de mim</span>
          </button>

          <div className="flex items-center gap-2 bg-slate-100 px-3 py-1.5 rounded-xl border border-slate-200 shrink-0">
            <span className="text-xs font-medium text-slate-600">Raio:</span>
            <input
              type="range"
              min={20}
              max={400}
              step={10}
              value={raioKm}
              onChange={(e) => onMudarRaio(Number(e.target.value))}
              className="w-16 sm:w-20 accent-emerald-600 cursor-pointer"
            />
            <span className="text-xs font-bold text-emerald-700 w-12 text-right whitespace-nowrap">
              {raioKm} km
            </span>
          </div>

          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 shrink-0">
            {[
              { label: "Hoje", dias: 1 },
              { label: "3d", dias: 3 },
              { label: "7d", dias: 7 },
              { label: "15d", dias: 15 },
              { label: "30d", dias: 30 },
            ].map((opcao) => (
              <button
                key={opcao.dias}
                onClick={() => onMudarDias(opcao.dias)}
                className={`text-xs font-semibold px-2.5 py-1 rounded-lg whitespace-nowrap transition cursor-pointer ${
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

        <div className="hidden xl:flex items-center gap-2 shrink-0">
          <BotaoPerfil />
          <button
            onClick={onLogout}
            className="flex items-center gap-1 rounded-xl bg-white hover:bg-red-50 border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:text-red-600 whitespace-nowrap transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sair
          </button>
        </div>
      </div>
    </header>
  );
}