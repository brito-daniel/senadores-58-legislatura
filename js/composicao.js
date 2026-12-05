// Visão "Composição": números agregados, gráfico de plenário e barras por partido.
import { agruparPorPartido, esc, fmtInt, fmtPct, lista } from "./dados.js";

const SVG_NS = "http://www.w3.org/2000/svg";

// Distribui n assentos em fileiras concêntricas de um semicírculo (mesma lógica do projeto anterior).
function calcularPosicoesAssentos(n, { raioMin, linhaEspaco, raioTeto, espacamento }) {
  if (n <= 0) return [];
  let numFileiras = 1;
  let capacidades = [];
  while (true) {
    capacidades = [];
    for (let i = 0; i < numFileiras; i++) {
      const raio = raioMin + i * linhaEspaco;
      capacidades.push({ raio, capacidade: Math.max(1, Math.floor((Math.PI * raio) / espacamento) + 1) });
    }
    const total = capacidades.reduce((soma, c) => soma + c.capacidade, 0);
    const raioAtual = raioMin + (numFileiras - 1) * linhaEspaco;
    if (total >= n || raioAtual >= raioTeto) break;
    numFileiras++;
  }
  const totalCapacidade = capacidades.reduce((soma, c) => soma + c.capacidade, 0);
  const escala = n / totalCapacidade;
  const porFileira = capacidades.map((c) => Math.max(1, Math.round(c.capacidade * escala)));
  let diferenca = n - porFileira.reduce((soma, v) => soma + v, 0);
  let idx = porFileira.length - 1;
  while (diferenca !== 0) {
    if (diferenca > 0) { porFileira[idx]++; diferenca--; }
    else if (porFileira[idx] > 1) { porFileira[idx]--; diferenca++; }
    idx = idx === 0 ? porFileira.length - 1 : idx - 1;
  }
  const posicoes = [];
  capacidades.forEach(({ raio }, i) => {
    const qtd = porFileira[i];
    for (let j = 0; j < qtd; j++) {
      const theta = qtd === 1 ? Math.PI / 2 : Math.PI - (Math.PI * j) / (qtd - 1);
      posicoes.push({ raio, theta });
    }
  });
  posicoes.sort((a, b) => b.theta - a.theta || a.raio - b.raio);
  return posicoes;
}

function hemiciclo(grupos, total) {
  const cfg = { raioMin: 70, linhaEspaco: 40, raioTeto: 230, espacamento: 26 };
  const posicoes = calcularPosicoesAssentos(total, cfg);
  const raioMax = Math.max(...posicoes.map((p) => p.raio));
  const margemLateral = 150;
  const largura = (raioMax + margemLateral) * 2;
  const altura = raioMax + 150;
  const cx = largura / 2;
  const cy = raioMax + 56;

  let cursor = 0;
  const assentos = [];
  const rotulos = [];
  grupos.forEach((g, i) => {
    const tom = i % 2 === 0 ? "a" : "b"; // dois tons de azul alternados separam as bancadas vizinhas
    const angulos = [];
    for (let k = 0; k < g.qtd; k++) {
      const { raio, theta } = posicoes[cursor++];
      angulos.push(theta);
      const x = (cx + raio * Math.cos(theta)).toFixed(1);
      const y = (cy - raio * Math.sin(theta)).toFixed(1);
      assentos.push(`<circle class="seat seat--${tom}" data-partido="${esc(g.sigla)}" cx="${x}" cy="${y}" r="8"><title>${esc(g.sigla)}: ${g.qtd}</title></circle>`);
    }
    const media = angulos.reduce((s, a) => s + a, 0) / angulos.length;
    rotulos.push({ sigla: g.sigla, qtd: g.qtd, media });
  });

  // Rótulos de todos os partidos (inclusive os de uma ou duas cadeiras) em volta do arco.
  // Nos lados, os rótulos que ficariam colados são afastados na vertical e ligados ao arco por uma linha.
  const GAP = 20;
  const rotulo = raioMax + 34;
  const itens = rotulos.map((r) => {
    const cos = Math.cos(r.media);
    const lado = cos > 0.25 ? "dir" : cos < -0.25 ? "esq" : "topo";
    return { ...r, lado, x: cx + rotulo * cos, y: cy - rotulo * Math.sin(r.media) };
  });
  for (const lado of ["dir", "esq"]) {
    const doLado = itens.filter((r) => r.lado === lado).sort((a, b) => a.y - b.y);
    for (let i = 1; i < doLado.length; i++) {
      if (doLado[i].y < doLado[i - 1].y + GAP) doLado[i].y = doLado[i - 1].y + GAP;
    }
  }
  const textos = [];
  const linhas = [];
  for (const r of itens) {
    const cos = Math.cos(r.media);
    const sen = Math.sin(r.media);
    const ancora = r.lado === "dir" ? "start" : r.lado === "esq" ? "end" : "middle";
    const deslocado = Math.abs(r.y - (cy - rotulo * sen)) > 1;
    if (deslocado) {
      const x0 = cx + (raioMax + 14) * cos;
      const y0 = cy - (raioMax + 14) * sen;
      const x1 = r.x + (r.lado === "dir" ? -4 : 4);
      linhas.push(`<line class="seat-leader" data-partido="${esc(r.sigla)}" x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${(r.y).toFixed(1)}"/>`);
    }
    textos.push(`<text class="seat-label" data-partido="${esc(r.sigla)}" x="${r.x.toFixed(1)}" y="${(r.y + 4).toFixed(1)}" text-anchor="${ancora}">${esc(r.sigla)} ${r.qtd}</text>`);
  }

  return `
    <svg class="hemiciclo__svg" viewBox="0 0 ${largura} ${altura}" role="img"
         aria-label="Gráfico de plenário com ${total} cadeiras distribuídas entre ${grupos.length} partidos">
      ${assentos.join("")}
      ${linhas.join("")}
      ${textos.join("")}
      <text class="hemiciclo__total" x="${cx}" y="${cy - 14}" text-anchor="middle">${total}</text>
      <text class="hemiciclo__total-sub" x="${cx}" y="${cy + 8}" text-anchor="middle">SENADORES</text>
    </svg>`;
}

function barras(itens, maximo, { total, mostrarPct }) {
  return `<div class="bars" role="list">
    ${itens.map((g) => `
      <button type="button" class="bars__row" role="listitem" data-partido="${esc(g.sigla)}" aria-label="${esc(g.sigla)}: ${g.valor}${mostrarPct ? ` (${fmtPct(g.valor, total)})` : ""}">
        <span class="bars__label">${esc(g.sigla)}</span>
        <span class="bars__track"><span class="bars__fill" style="width:${(g.valor / maximo) * 100}%"></span></span>
        <span class="bars__value">${g.valor}${mostrarPct ? ` <small>${fmtPct(g.valor, total)}</small>` : ""}</span>
      </button>`).join("")}
  </div>`;
}

export function renderComposicao(raiz, dados) {
  const total = dados.length;
  const grupos = agruparPorPartido(dados);
  const conta = (cond) => dados.filter((s) => s.condicao === cond).length;
  const novos = dados.filter((s) => s.condicao === "novo");
  const nNovos = novos.length;
  const nDep = novos.filter((s) => s.deputado === true).length;
  const nSemInfo = novos.filter((s) => s.deputado === null).length;
  const mulheres = dados.filter((s) => s.sexo === "F");
  const nMulheres = mulheres.length;

  const maior = grupos[0];
  const top3 = grupos.slice(0, 3);
  const somaTop3 = top3.reduce((s, g) => s + g.qtd, 0);
  const pequenos = grupos.filter((g) => g.qtd <= 2).length;
  const gruposFem = grupos.filter((g) => g.mulheres > 0).sort((a, b) => b.mulheres - a.mulheres || b.qtd - a.qtd);
  const maisFem = gruposFem[0];

  raiz.innerHTML = `
    <div class="container">
      <p class="kicker">Composição</p>
      <h2 id="h-composicao" class="title-mark" tabindex="-1">Quem chega, quem fica</h2>
      <p class="lead">Dos ${total} senadores de 2027, ${conta("novo")} chegam eleitos em 2026, ${conta("reeleito")} foram reeleitos e ${conta("meio_mandato") + conta("suplente")} seguem no mandato iniciado em 2023 (${conta("suplente")} deles como suplentes que assumem a vaga).</p>

      <div class="grid grid--4 stats">
        <div class="stat"><div class="stat__value">${conta("novo")}</div><p class="stat__label">senadores chegam em 2027, eleitos em 2026</p></div>
        <div class="stat"><div class="stat__value">${conta("reeleito")}</div><p class="stat__label">senadores reeleitos</p></div>
        <div class="stat"><div class="stat__value">${conta("meio_mandato")}</div><p class="stat__label">em meio de mandato, até 2031</p></div>
        <div class="stat"><div class="stat__value">${conta("suplente")}</div><p class="stat__label">suplentes que assumem a vaga do titular eleito governador</p></div>
      </div>

      <div class="grid grid--2 stats stats--second">
        <div class="stat">
          <div class="stat__value">${nDep}<span class="stat__of"> de ${nNovos}</span></div>
          <p class="stat__label">dos que chegam em 2027 são deputados federais atualmente</p>
          ${nSemInfo > 0 ? `<p class="stat__source">Dado ainda não informado para ${nSemInfo} dos que chegam em 2027.</p>` : ""}
        </div>
        <div class="stat">
          <div class="stat__value">${nMulheres}<span class="stat__of"> de ${total}</span></div>
          <p class="stat__label">senadores serão mulheres (${fmtPct(nMulheres, total)} da bancada)</p>
        </div>
      </div>
    </div>

    <div class="container composicao__graficos">
      <div class="chart" id="grafico-plenario">
        <h3 class="chart__title">${esc(maior.sigla)} terá a maior bancada, com ${maior.qtd} das ${total} cadeiras</h3>
        <p class="chart__sub">Os três maiores partidos (${lista(top3.map((g) => g.sigla))}) somam ${somaTop3} cadeiras, ${fmtPct(somaTop3, total)} do Senado. Passe o mouse ou foque um partido para destacar as cadeiras.</p>
        <div class="hemiciclo">${hemiciclo(grupos, total)}</div>
      </div>

      <div class="grid grid--2 composicao__barras">
        <div class="chart">
          <h3 class="chart__title">${grupos.length} partidos terão assento; ${pequenos} deles com uma ou duas cadeiras</h3>
          <p class="chart__sub">Cadeiras por partido, de ${maior.qtd} a ${grupos[grupos.length - 1].qtd}.</p>
          ${barras(grupos.map((g) => ({ sigla: g.sigla, valor: g.qtd })), maior.qtd, { total, mostrarPct: true })}
        </div>
        <div class="chart">
          <h3 class="chart__title">As mulheres serão ${nMulheres} dos ${total} senadores (${fmtPct(nMulheres, total)})</h3>
          <p class="chart__sub">${esc(maisFem.sigla)} terá a maior bancada feminina, com ${maisFem.mulheres}. Senadoras por partido.</p>
          ${barras(gruposFem.map((g) => ({ sigla: g.sigla, valor: g.mulheres })), maisFem.mulheres, { total: nMulheres, mostrarPct: false })}
        </div>
      </div>
    </div>`;

  ligarDestaque(raiz);
}

// Destaque cruzado entre cadeiras, rótulos e barras: hover/foco destaca; clique fixa.
function ligarDestaque(raiz) {
  let fixado = null;
  const itens = raiz.querySelectorAll("[data-partido]");
  const aplicar = (sigla) => {
    raiz.classList.toggle("tem-destaque", !!sigla);
    itens.forEach((el) => el.classList.toggle("is-on", !!sigla && el.dataset.partido === sigla));
  };
  const alvo = (e) => e.target.closest("[data-partido]");
  raiz.addEventListener("mouseover", (e) => { const el = alvo(e); if (el) aplicar(el.dataset.partido); });
  raiz.addEventListener("mouseout", (e) => { if (alvo(e)) aplicar(fixado); });
  raiz.addEventListener("focusin", (e) => { const el = alvo(e); if (el) aplicar(el.dataset.partido); });
  raiz.addEventListener("focusout", (e) => { if (alvo(e)) aplicar(fixado); });
  raiz.addEventListener("click", (e) => {
    const el = e.target.closest(".bars__row");
    if (!el) return;
    fixado = fixado === el.dataset.partido ? null : el.dataset.partido;
    el.setAttribute("aria-pressed", String(fixado === el.dataset.partido));
    aplicar(fixado);
  });
}
