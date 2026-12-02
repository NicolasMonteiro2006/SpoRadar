"use client";

import { useState, useEffect } from "react";
import { Camera } from "lucide-react";
import { UsuarioLogado } from "@/types";
import { redimensionarFotoPerfil } from "@/utils/imagemPerfil";

interface PerfilModalProps {
  aberto: boolean;
  usuario: UsuarioLogado;
  onFechar: () => void;
  onAtualizarUsuario: (atualizado: UsuarioLogado) => void;
  onExcluirOuSair: () => void;
  onPartidasSincronizadas: () => void;
}

export default function PerfilModal({
  aberto,
  usuario,
  onFechar,
  onAtualizarUsuario,
  onExcluirOuSair,
  onPartidasSincronizadas,
}: PerfilModalProps) {
  const [nome, setNome] = useState(usuario.nome);
  const [email, setEmail] = useState(usuario.email);
  const [cidadeBase, setCidadeBase] = useState(usuario.cidadeBase || "");
  const [fotoPerfil, setFotoPerfil] = useState<string | null>(usuario.fotoPerfil || null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [confirmarExclusao, setConfirmarExclusao] = useState(false);
  const [sincronizando, setSincronizando] = useState(false);

  useEffect(() => {
    setNome(usuario.nome);
    setEmail(usuario.email);
    setCidadeBase(usuario.cidadeBase || "");
    setFotoPerfil(usuario.fotoPerfil || null);
    setMensagem(null);
    setErro(null);
    setConfirmarExclusao(false);
  }, [aberto, usuario]);

  if (!aberto) return null;

  const lerRespostaSegura = async (res: Response) => {
    const texto = await res.text();
    try {
      return texto ? JSON.parse(texto) : {};
    } catch {
      return { erro: texto || `Erro HTTP ${res.status}` };
    }
  };

  const handleTrocarFoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErro(null);
    try {
      const base64 = await redimensionarFotoPerfil(file);
      setFotoPerfil(base64);
    } catch (err: any) {
      setErro(err.message || "Não foi possível carregar a foto.");
    }
  };

  const handleSalvar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    setMensagem(null);

    try {
      const res = await fetch("http://localhost:8080/api/usuarios/me", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${usuario.token}`,
        },
        body: JSON.stringify({
          nome,
          email,
          cidadeBase,
          raioPadraoKm: usuario.raioPadraoKm,
          fotoPerfil: fotoPerfil ?? "",
        }),
      });

      const data = await lerRespostaSegura(res);

      if (res.status === 403) {
        setErro("Sessão expirada ou sem permissão. Faça login novamente.");
        return;
      }

      if (!res.ok) {
        setErro(data.erro || "Não foi possível salvar.");
        return;
      }

      onAtualizarUsuario({
        ...usuario,
        ...data,
        token: usuario.token,
        fotoPerfil: data.fotoPerfil ?? fotoPerfil,
      });
      setMensagem("Perfil atualizado com sucesso.");
    } catch {
      setErro("Não foi possível conectar ao servidor.");
    }
  };

  const handleExcluirConta = async () => {
    setErro(null);
    try {
      const res = await fetch("http://localhost:8080/api/usuarios/me", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${usuario.token}` },
      });

      if (res.ok) {
        onExcluirOuSair();
        onFechar();
      } else {
        const data = await lerRespostaSegura(res);
        setErro(data.erro || "Erro ao excluir conta.");
      }
    } catch {
      setErro("Não foi possível conectar ao servidor.");
    }
  };

  const handleSincronizarJogos = async () => {
    setSincronizando(true);
    setErro(null);
    setMensagem(null);
    try {
      const res = await fetch("http://localhost:8080/api/partidas/sincronizar?dias=2", {
        method: "POST",
        headers: { Authorization: `Bearer ${usuario.token}` },
      });

      const data = await lerRespostaSegura(res);

      if (res.status === 403) {
        setErro("Sem permissão de administrador. Faça logout e login novamente.");
        return;
      }

      if (res.ok) {
        setMensagem(`${data.partidasImportadas ?? 0} partidas sincronizadas.`);
        onPartidasSincronizadas();
      } else {
        setErro(data.erro || `Falha ao sincronizar (HTTP ${res.status}).`);
      }
    } catch {
      setErro("Não foi possível conectar ao servidor.");
    } finally {
      setSincronizando(false);
    }
  };

  const handleSincronizarClubes = async () => {
    setSincronizando(true);
    setErro(null);
    setMensagem(null);
    try {
      const res = await fetch("http://localhost:8080/api/clubes/sincronizar-brasil", {
        method: "POST",
        headers: { Authorization: `Bearer ${usuario.token}` },
      });

      const data = await lerRespostaSegura(res);

      if (res.status === 403) {
        setErro("Sem permissão de administrador. Faça logout e login novamente.");
        return;
      }

      if (res.ok) {
        setMensagem(`${data.totalImportados ?? 0} clubes brasileiros carregados no banco.`);
      } else {
        setErro(data.erro || `Falha ao importar clubes (HTTP ${res.status}).`);
      }
    } catch {
      setErro("Não foi possível conectar ao servidor.");
    } finally {
      setSincronizando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 text-slate-900 shadow-xl space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-base font-bold text-slate-900">Minha Conta</h2>
          <button
            type="button"
            onClick={onFechar}
            className="text-slate-400 hover:text-slate-700 text-sm px-2 py-1 rounded cursor-pointer"
          >
            ✕
          </button>
        </div>

        {mensagem && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800">
            {mensagem}
          </div>
        )}
        {erro && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
            {erro}
          </div>
        )}

        <form onSubmit={handleSalvar} className="space-y-3">
          <div className="flex items-center gap-3 pb-1">
            <label className="relative cursor-pointer shrink-0">
              <div className="w-16 h-16 rounded-full bg-slate-100 border-2 border-dashed border-slate-300 hover:border-emerald-500 flex items-center justify-center overflow-hidden transition">
                {fotoPerfil ? (
                  <img src={fotoPerfil} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  <Camera className="w-5 h-5 text-slate-400" />
                )}
              </div>
              <input type="file" accept="image/*" onChange={handleTrocarFoto} className="hidden" />
            </label>
            <div className="text-xs text-slate-500">
              Clique no círculo para escolher uma foto e depois clique em{" "}
              <strong className="text-slate-700">Salvar alterações</strong>.
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nome</label>
            <input
              type="text"
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Digite seu nome"
              className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">E-mail</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Digite seu e-mail"
                className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Cidade base</label>
              <input
                type="text"
                required
                value={cidadeBase}
                onChange={(e) => setCidadeBase(e.target.value)}
                placeholder="Digite sua cidade"
                className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-sm text-slate-900"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 py-2.5 text-xs font-semibold text-white transition cursor-pointer"
          >
            Salvar alterações
          </button>
        </form>

        {usuario.role === "ROLE_ADMIN" && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 space-y-2.5">
            <p className="text-xs font-bold text-amber-900">Administração</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={sincronizando}
                onClick={handleSincronizarJogos}
                className="rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 px-3 py-1.5 text-xs font-semibold text-white transition cursor-pointer"
              >
                {sincronizando ? "Sincronizando..." : "Sincronizar Jogos"}
              </button>
              <button
                type="button"
                disabled={sincronizando}
                onClick={handleSincronizarClubes}
                className="rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 px-3 py-1.5 text-xs font-semibold text-white transition cursor-pointer"
              >
                {sincronizando ? "Importando..." : "Importar Clubes (BR)"}
              </button>
            </div>
          </div>
        )}

        <div className="border-t border-slate-100 pt-3 flex items-center justify-between">
          {!confirmarExclusao ? (
            <button
              type="button"
              onClick={() => setConfirmarExclusao(true)}
              className="text-xs font-medium text-red-600 hover:text-red-700 cursor-pointer"
            >
              Excluir minha conta
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExcluirConta}
                className="rounded-lg bg-red-600 hover:bg-red-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                Confirmar exclusão
              </button>
              <button
                type="button"
                onClick={() => setConfirmarExclusao(false)}
                className="text-xs text-slate-500 hover:text-slate-700 px-2 cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}