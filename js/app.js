// Roteamento por hash e orquestração das visões.
//   #/composicao            Composição (padrão)
//   #/senadores?g=partido   Lista (g = partido | uf | feminina)
//   #/senador/<slug>        Detalhe
import { carregarSenadores, esc } from "./dados.js";
import { renderComposicao } from "./composicao.js";
import { renderLista, renderDetalhe } from "./senadores.js";

const el = {
  hero: document.getElementById("hero"),
  composicao: document.getElementById("view-composicao"),
  senadores: document.getElementById("view-senadores"),
  detalhe: document.getElementById("view-detalhe"),
};

// Botão "Topo": aparece só na lista de senadores, depois de rolar um pouco.
const topo = document.createElement("button");
topo.type = "button";
topo.className = "topo";
topo.setAttribute("aria-label", "Voltar ao topo da página");
topo.innerHTML = '<span aria-hidden="true">↑</span> Topo';
document.body.appendChild(topo);
let visaoAtual = "composicao";
const atualizarTopo = () => topo.classList.toggle("is-visivel", visaoAtual === "senadores" && window.scrollY > 500);
topo.addEventListener("click", () => {
  const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduzir ? "auto" : "smooth" });
  document.getElementById("h-senadores")?.focus({ preventScroll: true });
});
window.addEventListener("scroll", atualizarTopo, { passive: true });

let dados = [];
let porSlug = new Map();

history.scrollRestoration = "manual";

function rota() {
  const bruto = location.hash.replace(/^#/, "") || "/composicao";
  const [caminho, consulta = ""] = bruto.split("?");
  return { caminho, params: new URLSearchParams(consulta) };
}

function mostrar(view) {
  for (const v of [el.composicao, el.senadores, el.detalhe]) v.hidden = v !== view;
  el.hero.hidden = view !== el.composicao;
}

function marcarNav(ativo) {
  document.querySelectorAll("[data-nav]").forEach((a) => {
    if (a.dataset.nav === ativo) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
}

function render() {
  const { caminho, params } = rota();
  visaoAtual = caminho.startsWith("/senador/") ? "detalhe" : caminho === "/senadores" ? "senadores" : "composicao";
  let focoEm;

  if (caminho.startsWith("/senador/")) {
    const slug = decodeURIComponent(caminho.slice("/senador/".length));
    const s = porSlug.get(slug);
    renderDetalhe(el.detalhe, s);
    mostrar(el.detalhe);
    marcarNav("senadores");
    document.title = s ? `${s.nome} — Senadores da 58ª Legislatura` : "Senador não encontrado";
    focoEm = document.getElementById("h-detalhe");
  } else if (caminho === "/senadores") {
    renderLista(el.senadores, dados, params.get("g") || "partido");
    mostrar(el.senadores);
    marcarNav("senadores");
    document.title = "Senadores — 58ª Legislatura";
    focoEm = document.getElementById("h-senadores");
  } else {
    renderComposicao(el.composicao, dados);
    mostrar(el.composicao);
    marcarNav("composicao");
    document.title = "Composição — Senadores da 58ª Legislatura (2027–2031)";
    focoEm = document.getElementById("h-composicao");
  }

  const y = history.state && typeof history.state.scrollY === "number" ? history.state.scrollY : 0;
  window.scrollTo(0, y);
  if (focoEm) focoEm.focus({ preventScroll: true });
  atualizarTopo();
}

// Guarda a posição de rolagem antes de abrir um senador, para o "Voltar" restaurar a lista.
document.addEventListener("click", (e) => {
  const link = e.target.closest("a.senador-card");
  if (link) {
    history.replaceState({ ...(history.state || {}), scrollY: window.scrollY }, "");
    sessionStorage.setItem("veio-da-lista", "1");
    return;
  }
  if (e.target.closest("[data-voltar]")) {
    if (sessionStorage.getItem("veio-da-lista") === "1") {
      sessionStorage.removeItem("veio-da-lista");
      history.back();
    } else {
      location.hash = "#/senadores";
    }
  }
});

window.addEventListener("hashchange", render);

(async function iniciar() {
  try {
    dados = await carregarSenadores();
    porSlug = new Map(dados.map((s) => [s.slug, s]));
    render();
  } catch (erro) {
    document.getElementById("view-composicao").hidden = false;
    document.getElementById("view-composicao").innerHTML =
      `<div class="container"><p class="callout"><strong>Erro</strong>${esc(erro.message)} Abra o site por um servidor local (python3 -m http.server).</p></div>`;
  }
})();
