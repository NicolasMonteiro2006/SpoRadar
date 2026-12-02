export interface ClubeResumo {
  id: number;
  nome: string;
  logoUrl: string | null;
  esporte: string;
}

export interface UsuarioLogado {
  token: string;
  nome: string;
  email: string;
  role: string;
  cidadeBase: string;
  raioPadraoKm: number;
  fotoPerfil: string | null;
  esportesPreferidos: string[];
  clubesFavoritos: ClubeResumo[];
}