// Dados e helpers compartilhados pelas visões.

export const REGIOES = ["Norte", "Nordeste", "Centro-Oeste", "Sudeste", "Sul"];

export const ESTADOS = {
  AC: "Acre", AL: "Alagoas", AM: "Amazonas", AP: "Amapá", BA: "Bahia", CE: "Ceará",
  DF: "Distrito Federal", ES: "Espírito Santo", GO: "Goiás", MA: "Maranhão",
  MG: "Minas Gerais", MS: "Mato Grosso do Sul", MT: "Mato Grosso", PA: "Pará",
  PB: "Paraíba", PE: "Pernambuco", PI: "Piauí", PR: "Paraná", RJ: "Rio de Janeiro",
  RN: "Rio Grande do Norte", RO: "Rondônia", RR: "Roraima", RS: "Rio Grande do Sul",
  SC: "Santa Catarina", SE: "Sergipe", SP: "São Paulo", TO: "Tocantins",
};

export const CONDICAO = {
  novo: "Chega em 2027",
  reeleito: "Reeleito",
  meio_mandato: "Meio de mandato",
  suplente: "Suplente que assume",
};

const collator = new Intl.Collator("pt-BR", { sensitivity: "base" });
export const porNome = (a, b) => collator.compare(a.nome, b.nome);

export async function carregarSenadores() {
  const resp = await fetch("data/senadores.json");
  if (!resp.ok) throw new Error(`Não foi possível carregar os dados (${resp.status}).`);
  return resp.json();
}

export function esc(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export const fmtInt = (n) => n.toLocaleString("pt-BR");
export const fmtPct = (parte, total) => `${Math.round((parte / total) * 100)}%`;

// [{ sigla, qtd, mulheres, membros }] ordenado por tamanho da bancada e depois pela sigla.
export function agruparPorPartido(lista) {
  const mapa = new Map();
  for (const s of lista) {
    if (!mapa.has(s.partido)) mapa.set(s.partido, { sigla: s.partido, qtd: 0, mulheres: 0, membros: [] });
    const g = mapa.get(s.partido);
    g.qtd++;
    g.membros.push(s);
    if (s.sexo === "F") g.mulheres++;
  }
  const grupos = [...mapa.values()];
  grupos.forEach((g) => g.membros.sort(porNome));
  return grupos.sort((a, b) => b.qtd - a.qtd || collator.compare(a.sigla, b.sigla));
}

// [{ regiao, estados: [{ uf, nome, membros }] }] na ordem Norte → Sul, estados em ordem alfabética.
export function agruparPorRegiaoEUf(lista) {
  return REGIOES.map((regiao) => {
    const ufs = [...new Set(lista.filter((s) => s.regiao === regiao).map((s) => s.uf))]
      .sort((a, b) => collator.compare(ESTADOS[a], ESTADOS[b]));
    return {
      regiao,
      estados: ufs.map((uf) => ({
        uf,
        nome: ESTADOS[uf],
        membros: lista.filter((s) => s.uf === uf).sort(porNome),
      })),
    };
  }).filter((r) => r.estados.length);
}

export function lista(itens) {
  if (itens.length <= 1) return itens.join("");
  return `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}
