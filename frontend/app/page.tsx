"use client";

import { useState, useEffect, useMemo } from "react";
import { API_URL } from "@/utils/api";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import { UsuarioLogado } from "@/types";
import type { Partida } from "@/components/MapaEstadios";
import HeaderRadar from "@/components/HeaderRadar";
import ListaPartidas from "@/components/ListaPartidas";
import PerfilModal from "@/components/PerfilModal";

const MapaEstadios = dynamic(() => import("@/components/MapaEstadios"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full flex items-center justify-center bg-slate-100 text-slate-500">
      <Loader2 className="w-6 h-6 animate-spin mr-2 text-emerald-600" />
      Carregando mapa interativo...
    </div>
  ),
});

export default function Home() {
  const router = useRouter();
  const [usuario, setUsuario] = useState<UsuarioLogado | null>(null);
  const [modalPerfilAberto, setModalPerfilAberto] = useState(false);

  const [cidadeInput, setCidadeInput] = useState("Americana, SP");
  const [raioKm, setRaioKm] = useState(150);
  const [diasFiltro, setDiasFiltro] = useState(7);
  const [campeonatoSelecionado, setCampeonatoSelecionado] = useState("TODOS");
  const [ordenacao, setOrdenacao] = useState<"distancia" | "data">("distancia");

  const [centroMapa, setCentroMapa] = useState({ lat: -22.7392, lon: -47.3315 });
  const [partidas, setPartidas] = useState<Partida[]>([]);
  const [partidaSelecionada, setPartidaSelecionada] = useState<Partida | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const buscarPartidas = async (params: {
    cidade?: string;
    lat?: number;
    lon?: number;
    raio?: number;
    dias?: number;
  }) => {
    setCarregando(true);
    setErro(null);

    try {
      const query = new URLSearchParams({
        raioKm: (params.raio ?? raioKm).toString(),
        dias: (params.dias ?? diasFiltro).toString(),
      });

      if (params.lat !== undefined && params.lon !== undefined) {
        query.append("lat", params.lat.toString());
        query.append("lon", params.lon.toString());
      } else if (params.cidade) {
        query.append("cidade", params.cidade);
      }

      const res = await fetch(`http://localhost:8080/api/partidas/proximas?${query}`);
      const data = await res.json();

      if (!res.ok) {
        setErro(data.erro || "Não foi possível buscar os jogos.");
        setPartidas([]);
        return;
      }

      setCentroMapa(data.centroBusca);
      setPartidas(data.partidas);
      setPartidaSelecionada(null);
      setCampeonatoSelecionado("TODOS");
    } catch {
      setErro("Não foi possível conectar ao servidor.");
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    const salvo = localStorage.getItem("sporadar_usuario");
    if (!salvo) {
      router.replace("/login");
      return;
    }

    try {
      const user: UsuarioLogado = JSON.parse(salvo);
      setUsuario(user);
      const cidadeInicial = user.cidadeBase || "Americana, SP";
      const raioInicial = user.raioPadraoKm || 150;
      setCidadeInput(cidadeInicial);
      setRaioKm(raioInicial);
      buscarPartidas({ cidade: cidadeInicial, raio: raioInicial });
    } catch {
      localStorage.removeItem("sporadar_usuario");
      router.replace("/login");
    }
  }, [router]);

  const partidasFiltradas = useMemo(() => {
    if (campeonatoSelecionado === "TODOS") return partidas;
    return partidas.filter((p) => p.campeonato === campeonatoSelecionado);
  }, [partidas, campeonatoSelecionado]);

  if (!usuario) {
    return <div className="min-h-screen bg-slate-950" />;
  }

  return (
    <div className="flex flex-col h-screen bg-slate-50 text-slate-900">
      <HeaderRadar
        cidadeInput={cidadeInput}
        setCidadeInput={setCidadeInput}
        raioKm={raioKm}
        onMudarRaio={(novoRaio) => {
          setRaioKm(novoRaio);
          cidadeInput === "Minha localização atual"
            ? buscarPartidas({ lat: centroMapa.lat, lon: centroMapa.lon, raio: novoRaio })
            : buscarPartidas({ cidade: cidadeInput, raio: novoRaio });
        }}
        diasFiltro={diasFiltro}
        onMudarDias={(novosDias) => {
          setDiasFiltro(novosDias);
          cidadeInput === "Minha localização atual"
            ? buscarPartidas({ lat: centroMapa.lat, lon: centroMapa.lon, dias: novosDias })
            : buscarPartidas({ cidade: cidadeInput, dias: novosDias });
        }}
        onBuscarCidade={(cidade) => buscarPartidas({ cidade })}
        onUsarMinhaLocalizacao={() => {
          if (!navigator.geolocation) {
            setErro("Seu navegador não suporta geolocalização.");
            return;
          }
          setCarregando(true);
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              setCidadeInput("Minha localização atual");
              buscarPartidas({ lat: pos.coords.latitude, lon: pos.coords.longitude });
            },
            () => {
              setCarregando(false);
              setErro("Permissão de localização negada.");
            }
          );
        }}
        usuario={usuario}
        onAbrirPerfil={() => setModalPerfilAberto(true)}
        onLogout={() => {
          localStorage.removeItem("sporadar_usuario");
          router.replace("/login");
        }}
      />

      <main className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        <ListaPartidas
          partidas={partidas}
          carregando={carregando}
          erro={erro}
          raioKm={raioKm}
          onAmpliarRaio={(novoRaio) => {
            setRaioKm(novoRaio);
            cidadeInput === "Minha localização atual"
              ? buscarPartidas({ lat: centroMapa.lat, lon: centroMapa.lon, raio: novoRaio })
              : buscarPartidas({ cidade: cidadeInput, raio: novoRaio });
          }}
          partidaSelecionada={partidaSelecionada}
          onSelecionarPartida={setPartidaSelecionada}
          ordenacao={ordenacao}
          onMudarOrdenacao={setOrdenacao}
          campeonatoSelecionado={campeonatoSelecionado}
          onMudarCampeonato={setCampeonatoSelecionado}
        />

        <section className="flex-1 h-1/2 lg:h-full relative">
          <MapaEstadios
            centro={centroMapa}
            raioKm={raioKm}
            partidas={partidasFiltradas}
            partidaSelecionada={partidaSelecionada}
            onSelecionarPartida={setPartidaSelecionada}
          />
        </section>
      </main>

      <PerfilModal
        aberto={modalPerfilAberto}
        usuario={usuario}
        onFechar={() => setModalPerfilAberto(false)}
        onAtualizarUsuario={(atualizado) => {
          setUsuario(atualizado);
          localStorage.setItem("sporadar_usuario", JSON.stringify(atualizado));
          setCidadeInput(atualizado.cidadeBase);
          buscarPartidas({ cidade: atualizado.cidadeBase });
        }}
        onExcluirOuSair={() => {
          localStorage.removeItem("sporadar_usuario");
          router.replace("/login");
        }}
        onPartidasSincronizadas={() => buscarPartidas({ cidade: cidadeInput })}
      />
    </div>
  );
}