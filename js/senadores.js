// Visão "Senadores": lista agrupada (partido, UF ou bancada feminina) e página de detalhe.
import { CONDICAO, ESTADOS, agruparPorPartido, agruparPorRegiaoEUf, esc, porNome } from "./dados.js";

export const AGRUPAMENTOS = [
  { id: "partido", rotulo: "Partido" },
  { id: "uf", rotulo: "UF" },
  { id: "feminina", rotulo: "Bancada feminina" },
];

function marcas(s) {
  const itens = [`<span class="tag">${esc(CONDICAO[s.condicao])}</span>`];
  if (s.condicao === "novo" && s.deputado === true) itens.push(`<span class="tag tag--suave">Deputado federal</span>`);
  return itens.join("");
}

function cartao(s) {
  return `
    <li>
      <a class="senador-card" href="#/senador/${esc(s.slug)}" data-slug="${esc(s.slug)}">
        <img class="senador-card__foto" src="${esc(s.foto)}" alt="Foto de ${esc(s.nome)}" width="320" height="400" loading="lazy">
        <span class="senador-card__corpo">
          <span class="senador-card__nome">${esc(s.nome)}</span>
          <span class="senador-card__meta">${esc(s.partido)} <span class="sep">/</span> ${esc(s.uf)}</span>
          <span class="senador-card__marcas">${marcas(s)}</span>
          ${s.obs ? `<span class="senador-card__obs">${esc(s.obs)}</span>` : ""}
        </span>
      </a>
    </li>`;
}

const grade = (membros) => `<ul class="senador-grid" role="list">${membros.map(cartao).join("")}</ul>`;

function porPartido(dados) {
  return agruparPorPartido(dados).map((g) => `
    <section class="grupo" aria-labelledby="g-${esc(g.sigla)}">
      <h3 class="grupo__titulo" id="g-${esc(g.sigla)}">${esc(g.sigla)} <span class="grupo__n">${g.qtd}</span></h3>
      ${grade(g.membros)}
    </section>`).join("");
}

function porUf(dados) {
  return agruparPorRegiaoEUf(dados).map((r) => {
    const n = r.estados.reduce((s, e) => s + e.membros.length, 0);
    return `
    <section class="regiao" aria-labelledby="r-${esc(r.regiao)}">
      <h3 class="regiao__titulo title-mark" id="r-${esc(r.regiao)}">${esc(r.regiao)} <span class="grupo__n">${n}</span></h3>
      ${r.estados.map((e) => `
        <section class="grupo" aria-labelledby="e-${esc(e.uf)}">
          <h4 class="grupo__titulo" id="e-${esc(e.uf)}">${esc(e.nome)} <span class="grupo__n">${esc(e.uf)}</span></h4>
          ${grade(e.membros)}
        </section>`).join("")}
    </section>`;
  }).join("");
}

function bancadaFeminina(dados) {
  const mulheres = dados.filter((s) => s.sexo === "F").sort(porNome);
  return `
    <section class="grupo" aria-labelledby="g-fem">
      <h3 class="grupo__titulo" id="g-fem">Bancada feminina <span class="grupo__n">${mulheres.length}</span></h3>
      ${grade(mulheres)}
    </section>`;
}

// Índice para pular direto a um partido, região ou estado.
function indice(atual, dados) {
  const chip = (alvo, rotulo, extra = "", titulo = "") =>
    `<button type="button" class="chip" data-alvo="${esc(alvo)}"${titulo ? ` title="${esc(titulo)}"` : ""}>${esc(rotulo)}${extra ? ` <span class="chip__n">${extra}</span>` : ""}</button>`;
  if (atual === "partido") {
    const grupos = agruparPorPartido(dados);
    return `
      <div class="indice" aria-label="Ir para o partido">
        <div class="indice__linha"><span class="indice__rotulo">Ir para o partido</span>
          ${grupos.map((g) => chip(`g-${g.sigla}`, g.sigla, g.qtd)).join("")}
        </div>
      </div>`;
  }
  if (atual === "uf") {
    const regioes = agruparPorRegiaoEUf(dados);
    return `
      <div class="indice" aria-label="Ir para a região ou o estado">
        <div class="indice__linha"><span class="indice__rotulo">Região</span>
          ${regioes.map((r) => chip(`r-${r.regiao}`, r.regiao, r.estados.reduce((n, e) => n + e.membros.length, 0))).join("")}
        </div>
        <div class="indice__linha"><span class="indice__rotulo">Estado</span>
          ${regioes.flatMap((r) => r.estados).map((e) => chip(`e-${e.uf}`, e.uf, "", e.nome)).join("")}
        </div>
      </div>`;
  }
  return "";
}

export function renderLista(raiz, dados, agrupamento) {
  const atual = AGRUPAMENTOS.some((a) => a.id === agrupamento) ? agrupamento : "partido";
  const corpo = atual === "uf" ? porUf(dados) : atual === "feminina" ? bancadaFeminina(dados) : porPartido(dados);
  raiz.innerHTML = `
    <div class="container">
      <p class="kicker">Senadores</p>
      <h1 id="h-senadores" class="view-title title-mark" tabindex="-1">Perfil de cada senador</h1>
      <p class="lead">Escolha como organizar a lista e clique em um senador para ver o perfil completo.</p>
      <div class="controles" role="group" aria-label="Agrupar senadores por">
        <span class="controles__rotulo">Agrupar por</span>
        ${AGRUPAMENTOS.map((a) => `<a class="seg${a.id === atual ? " is-ativo" : ""}" href="#/senadores?g=${a.id}" ${a.id === atual ? 'aria-current="true"' : ""}>${esc(a.rotulo)}</a>`).join("")}
      </div>
      ${indice(atual, dados)}
      <div class="lista">${corpo}</div>
    </div>`;

  raiz.querySelectorAll("[data-alvo]").forEach((botao) => {
    botao.addEventListener("click", () => {
      const alvo = document.getElementById(botao.dataset.alvo);
      if (!alvo) return;
      alvo.scrollIntoView({ behavior: "smooth", block: "start" });
      alvo.setAttribute("tabindex", "-1");
      alvo.focus({ preventScroll: true });
    });
  });
}

export function renderDetalhe(raiz, s) {
  if (!s) {
    raiz.innerHTML = `
      <div class="container container--text">
        <h1 id="h-detalhe" class="view-title" tabindex="-1">Senador não encontrado</h1>
        <p><a class="btn btn--link" href="#/senadores">← Voltar para a lista de senadores</a></p>
      </div>`;
    return;
  }
  const linhas = [
    ["Partido", s.partido],
    ["Estado", `${ESTADOS[s.uf]} (${s.uf})`],
    ["Região", s.regiao],
    ["Mandato", s.mandato],
    ["Condição", CONDICAO[s.condicao]],
  ];
  if (s.condicao === "novo") {
    linhas.push(["Deputado federal atualmente", s.deputado === true ? "Sim" : s.deputado === false ? "Não" : "Não informado"]);
  }
  const paragrafos = (s.biografia || "").split(/\n+/).filter(Boolean);

  raiz.innerHTML = `
    <div class="container">
      <p><button type="button" class="btn btn--link" data-voltar>← Voltar</button></p>
      <article class="detalhe">
        <img class="detalhe__foto" src="${esc(s.foto)}" alt="Foto de ${esc(s.nome)}" width="320" height="400">
        <div>
          <p class="kicker">${esc(s.partido)} <span class="sep">/</span> ${esc(ESTADOS[s.uf])}</p>
          <h1 id="h-detalhe" class="view-title title-mark" tabindex="-1">${esc(s.nome)}</h1>
          <div class="senador-card__marcas detalhe__marcas">${marcas(s)}</div>
          ${s.obs ? `<div class="callout"><strong>Observação</strong>${esc(s.obs)}.</div>` : ""}
          <dl class="detalhe__dados">
            ${linhas.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}
          </dl>
          <h3 class="detalhe__bio-titulo">Biografia</h3>
          ${paragrafos.length ? paragrafos.map((p) => `<p>${esc(p)}</p>`).join("") : `<p class="small">Biografia ainda não disponível.</p>`}
        </div>
      </article>
    </div>`;
}
