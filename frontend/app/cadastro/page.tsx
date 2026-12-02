"use client";

import { useState, useEffect, useMemo } from "react";
import { API_URL } from "@/utils/api";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trophy, Loader2, Camera, MapPin, ShieldCheck, X } from "lucide-react";
import { ClubeResumo } from "@/types";
import { redimensionarFotoPerfil } from "@/utils/imagemPerfil";

interface MunicipioIBGE {
  nomeCompleto: string;
}

const ESPORTES_DISPONIVEIS = [
  { id: "FUTEBOL", label: "Futebol", disponivel: true },
  { id: "BASQUETE", label: "Basquete", disponivel: false },
  { id: "VOLEI", label: "Vôlei", disponivel: false },
];

export default function CadastroPage() {
  const router = useRouter();

  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmarSenha, setConfirmarSenha] = useState("");
  const [dataNascimento, setDataNascimento] = useState("");
  const [fotoPerfil, setFotoPerfil] = useState<string | null>(null);

  const [cidadeBase, setCidadeBase] = useState("");
  const [municipios, setMunicipios] = useState<MunicipioIBGE[]>([]);
  const [mostrarSugestoesCidade, setMostrarSugestoesCidade] = useState(false);

  const [raioPadraoKm, setRaioPadraoKm] = useState(150);
  const [esportesPreferidos, setEsportesPreferidos] = useState<string[]>(["FUTEBOL"]);

  const [buscaClube, setBuscaClube] = useState("");
  const [clubesEncontrados, setClubesEncontrados] = useState<ClubeResumo[]>([]);
  const [clubesSelecionados, setClubesSelecionados] = useState<ClubeResumo[]>([]);

  const [consentimentoLgpd, setConsentimentoLgpd] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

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

  const sugestoesCidades = useMemo(() => {
    const termo = cidadeBase.trim().toLowerCase();
    if (termo.length < 2 || municipios.length === 0) return [];
    return municipios
      .filter((m) => m.nomeCompleto.toLowerCase().includes(termo))
      .slice(0, 5);
  }, [cidadeBase, municipios]);

  useEffect(() => {
    if (!esportesPreferidos.includes("FUTEBOL")) return;

    const timer = setTimeout(() => {
      const query = buscaClube.trim()
        ? `?esporte=FUTEBOL&busca=${encodeURIComponent(buscaClube.trim())}`
        : `?esporte=FUTEBOL`;

      fetch(`${API_URL}/api/clubes${query}`)
        .then((res) => (res.ok ? res.json() : []))
        .then((lista: ClubeResumo[]) => setClubesEncontrados(lista))
        .catch(() => setClubesEncontrados([]));
    }, 250);

    return () => clearTimeout(timer);
  }, [buscaClube, esportesPreferidos]);

  const handleUploadFoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;
    setErro(null);
    try {
      const base64 = await redimensionarFotoPerfil(arquivo);
      setFotoPerfil(base64);
    } catch (err: any) {
      setErro(err.message || "Não foi possível carregar a foto.");
    }
  };

  const toggleEsporte = (id: string) => {
    setEsportesPreferidos((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const adicionarClube = (clube: ClubeResumo) => {
    if (!clubesSelecionados.some((c) => c.id === clube.id)) {
      setClubesSelecionados([...clubesSelecionados, clube]);
    }
    setBuscaClube("");
  };

  const removerClube = (id: number) => {
    setClubesSelecionados(clubesSelecionados.filter((c) => c.id !== id));
  };

  const handleCadastro = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);

    if (senha !== confirmarSenha) {
      setErro("As senhas digitadas não coincidem.");
      return;
    }

    if (!consentimentoLgpd) {
      setErro("Você precisa aceitar os Termos de Uso e Política de Privacidade.");
      return;
    }

    setCarregando(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/cadastro`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome,
          email,
          senha,
          cidadeBase,
          dataNascimento,
          raioPadraoKm,
          esportesPreferidos,
          clubesFavoritosIds: clubesSelecionados.map((c) => c.id),
          fotoPerfil: fotoPerfil || null,
          consentimentoLgpd,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErro(data.erro || "Verifique os campos preenchidos.");
        return;
      }

    localStorage.setItem("sporadar_usuario", JSON.stringify(data));
    window.location.href = "/";
    } catch {
      setErro("Não foi possível conectar ao servidor.");
    } finally {
      setCarregando(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4 py-10">
      <div className="w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-800 p-6 sm:p-8 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-5 mb-6">
          <div className="flex items-center gap-3">
            <div className="bg-emerald-600 text-white p-2.5 rounded-xl">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-white">Criar conta no SpoRadar</h1>
              <p className="text-xs text-slate-400">
                Personalize sua cidade, raio de busca e esportes favoritos
              </p>
            </div>
          </div>

          <Link
            href="/login"
            className="text-xs font-semibold text-emerald-400 hover:text-emerald-300"
          >
            Já tenho conta →
          </Link>
        </div>

        {erro && (
          <div className="mb-5 rounded-xl bg-red-950/60 border border-red-800 px-4 py-3 text-xs text-red-200">
            {erro}
          </div>
        )}

        <form onSubmit={handleCadastro} className="space-y-5">
          {/* Foto de Perfil + Nome */}
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <label className="relative group cursor-pointer shrink-0">
              <div className="w-20 h-20 rounded-full bg-slate-800 border-2 border-dashed border-slate-600 group-hover:border-emerald-500 flex items-center justify-center overflow-hidden transition">
                {fotoPerfil ? (
                  <img
                    src={fotoPerfil}
                    alt="Avatar"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Camera className="w-6 h-6 text-slate-400 group-hover:text-emerald-400" />
                )}
              </div>
              <span className="block text-[10px] text-center text-slate-400 mt-1">
                {fotoPerfil ? "Trocar foto" : "Foto (opcional)"}
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleUploadFoto}
                className="hidden"
              />
            </label>

            <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Nome ou Apelido *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: João Silva"
                  className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Data de Nascimento *
                </label>
                <input
                  type="date"
                  required
                  value={dataNascimento}
                  onChange={(e) => setDataNascimento(e.target.value)}
                  className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* E-mail e Senhas */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                E-mail *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="usuario@exemplo.com"
                className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Senha (mín. 8) *
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Confirmar Senha *
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmarSenha}
                onChange={(e) => setConfirmarSenha(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Cidade Base + Raio Padrão */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="relative">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Cidade onde mora *
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-emerald-500 absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  value={cidadeBase}
                  onFocus={() => setMostrarSugestoesCidade(true)}
                  onChange={(e) => {
                    setCidadeBase(e.target.value);
                    setMostrarSugestoesCidade(true);
                  }}
                  placeholder="Ex: São Paulo, SP"
                  className="w-full rounded-xl bg-slate-800 border border-slate-700 pl-9 pr-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              {mostrarSugestoesCidade && sugestoesCidades.length > 0 && (
                <ul className="absolute left-0 right-0 mt-1 bg-slate-800 border border-slate-700 rounded-xl shadow-xl overflow-hidden z-30">
                  {sugestoesCidades.map((c) => (
                    <li key={c.nomeCompleto}>
                      <button
                        type="button"
                        onClick={() => {
                          setCidadeBase(c.nomeCompleto);
                          setMostrarSugestoesCidade(false);
                        }}
                        className="w-full text-left px-3.5 py-2 text-xs text-slate-200 hover:bg-emerald-600 hover:text-white transition cursor-pointer"
                      >
                        {c.nomeCompleto}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Raio padrão de busca: <span className="text-emerald-400 font-bold">{raioPadraoKm} km</span>
              </label>
              <div className="bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 flex items-center gap-3">
                <input
                  type="range"
                  min={20}
                  max={400}
                  step={10}
                  value={raioPadraoKm}
                  onChange={(e) => setRaioPadraoKm(Number(e.target.value))}
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Esportes de Interesse */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-2">
              Esportes que gostaria de acompanhar
            </label>
            <div className="flex flex-wrap gap-2">
              {ESPORTES_DISPONIVEIS.map((esp) => {
                const ativo = esportesPreferidos.includes(esp.id);
                return (
                  <button
                    key={esp.id}
                    type="button"
                    onClick={() => toggleEsporte(esp.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer flex items-center gap-1.5 ${
                      ativo
                        ? "bg-emerald-600/20 border-emerald-500 text-emerald-300"
                        : "bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <span>{esp.label}</span>
                    {!esp.disponivel && (
                      <span className="text-[10px] bg-slate-700 text-slate-300 px-1.5 py-0.5 rounded">
                        Em breve
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Clube do Coração */}
          {esportesPreferidos.includes("FUTEBOL") && (
            <div className="rounded-xl bg-slate-800/60 border border-slate-700/80 p-4 space-y-3">
              <label className="block text-xs font-semibold text-slate-200">
                Time do coração (opcional)
              </label>

              {clubesSelecionados.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {clubesSelecionados.map((clube) => (
                    <span
                      key={clube.id}
                      className="inline-flex items-center gap-1.5 bg-emerald-600/20 border border-emerald-500/50 text-emerald-200 text-xs font-medium px-2.5 py-1 rounded-full"
                    >
                      {clube.logoUrl && (
                        <img src={clube.logoUrl} alt="" className="w-4 h-4 object-contain" />
                      )}
                      {clube.nome}
                      <button
                        type="button"
                        onClick={() => removerClube(clube.id)}
                        className="hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <input
                type="text"
                value={buscaClube}
                onChange={(e) => setBuscaClube(e.target.value)}
                placeholder="Digite o nome do clube..."
                className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3.5 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
              />

              {clubesEncontrados.length > 0 && (
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pt-1">
                  {clubesEncontrados.map((clube) => (
                    <button
                      key={clube.id}
                      type="button"
                      onClick={() => adicionarClube(clube)}
                      className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-700 border border-slate-700 px-2.5 py-1.5 rounded-lg text-xs text-slate-200 transition cursor-pointer"
                    >
                      {clube.logoUrl && (
                        <img src={clube.logoUrl} alt="" className="w-4 h-4 object-contain" />
                      )}
                      {clube.nome}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-400 pt-1">
            <input
              type="checkbox"
              checked={consentimentoLgpd}
              onChange={(e) => setConsentimentoLgpd(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-600 accent-emerald-600"
            />
            <span>
              Li e concordo com os Termos de Uso e com o tratamento dos meus dados
              pessoais conforme a Política de Privacidade (LGPD - Lei nº 13.709/2018).
            </span>
          </label>

          <button
            type="submit"
            disabled={carregando}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 py-3 text-sm font-semibold text-white transition cursor-pointer"
          >
            {carregando ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ShieldCheck className="w-4 h-4" />
            )}
            Concluir cadastro
          </button>
        </form>
      </div>
    </div>
  );
}