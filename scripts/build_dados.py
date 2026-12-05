"""Gera data/senadores.json a partir de:
  - data/senadores_proxima_legislatura.csv  (base: UF, partido, mandato, situação, foto do Senado)
  - data/notion_export.json                 (página do Notion: biografia, "Deputado federal?" e ajustes)
  - data/parlamentares_senado.json          (sexo dos senadores atuais)
  - fotos/<slug>.jpg                        (fotos padronizadas)

Uso: python3 scripts/build_dados.py
Para atualizar a partir do Notion: salve o resultado do notion-fetch da página
"Senadores da próxima legislatura (2027)" em data/notion_export.json e rode de novo.
"""
import csv
import json
import re
import sys
import unicodedata
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from util import slug

RAIZ = Path(__file__).resolve().parent.parent
DATA = RAIZ / "data"
FOTOS = RAIZ / "fotos"

REGIOES = {
    "Norte": ["AC", "AM", "AP", "PA", "RO", "RR", "TO"],
    "Nordeste": ["AL", "BA", "CE", "MA", "PB", "PE", "PI", "RN", "SE"],
    "Centro-Oeste": ["DF", "GO", "MS", "MT"],
    "Sudeste": ["ES", "MG", "RJ", "SP"],
    "Sul": ["PR", "RS", "SC"],
}
REGIAO_DA_UF = {uf: r for r, ufs in REGIOES.items() for uf in ufs}

# Sexo dos 43 que ainda não estão no cadastro do Senado (os 38 atuais vêm do JSON do Senado).
# Atribuído pelo nome e conferido pelo autor em 04/12/2026.
MULHERES_NOVAS = {
    "Mara Rocha", "Rayssa Furlan", "Luizianne Lins", "Bia Kicis", "Michelle Bolsonaro",
    "Gracinha Caiado", "Marília Campos", "Marina JHC", "Marília Arraes", "Samanda de Lula",
    "Teresa Surita", "Carol de Toni", "Cheila Moreira",
}

CAMPOS = ["Região", "UF", "Partido", "Mandato", "Situação", "Foto", "Deputado federal atualmente?", "Biografia"]


def norm(s):
    s = unicodedata.normalize("NFD", s.lower())
    return "".join(c for c in s if unicodedata.category(c) != "Mn").strip()


def limpar(txt):
    txt = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", txt)  # links markdown → texto
    txt = re.sub(r"</?[a-zA-Z][^>]*>", "", txt)
    return re.sub(r"\s+", " ", txt).strip()


def ler_notion():
    texto = json.load(open(DATA / "notion_export.json", encoding="utf-8"))["text"]
    texto = texto.split("<content>", 1)[-1].split("</content>", 1)[0]
    blocos = re.split(r"\n### ", texto)[1:]
    saida = {}
    for bloco in blocos:
        linhas = bloco.split("\n")
        nome = linhas[0].strip()
        campos, atual = {}, None
        for linha in linhas[1:]:
            if re.match(r"^#{1,2} ", linha):  # cabeçalho de estado/região encerra o bloco
                break
            bruta = re.sub(r"^\s*-\s*", "", re.sub(r"</?(ul|li)>", "", linha)).strip()
            if not bruta:
                continue
            sem_tags = limpar_tags_negrito(bruta)
            rotulo, sep, valor = sem_tags.partition(":")
            if sep and rotulo.strip() in CAMPOS and bruta.lstrip().startswith("<b>"):
                atual = rotulo.strip()
                campos[atual] = valor.strip()
            elif atual:
                campos[atual] += " " + sem_tags
        saida[nome] = {k: limpar(v) for k, v in campos.items()}
    return saida


def limpar_tags_negrito(s):
    return re.sub(r"</?b>", "", s)


def condicao(situacao):
    s = norm(situacao)
    if s.startswith("suplente"):
        return "suplente"
    if s.startswith("novo"):
        return "novo"
    if s.startswith("reeleito"):
        return "reeleito"
    if s.startswith("mandato em curso"):
        return "meio_mandato"
    return "desconhecida"


def sim_nao(v):
    v = norm(v or "")
    if v.startswith("sim"):
        return True
    if v.startswith("nao"):
        return False
    return None


def main():
    csv_rows = list(csv.DictReader(open(DATA / "senadores_proxima_legislatura.csv", encoding="utf-8-sig"), delimiter=";"))
    notion = ler_notion()
    atuais = json.load(open(DATA / "parlamentares_senado.json", encoding="utf-8"))
    sexo_atual = {(norm(p["NomeParlamentar"]), p["UfParlamentar"]): p["SexoParlamentar"] for p in atuais}

    pend = {"sem_biografia": [], "deputado_vazio": [], "sem_notion": [], "foto_faltando": [], "diferencas_notion_csv": [], "sexo_inferido": []}
    registros = []
    for r in csv_rows:
        nome, uf = r["Senador"], r["UF"]
        n = notion.get(nome)
        if n is None:
            pend["sem_notion"].append(nome)
            n = {}
        partido = n.get("Partido") or r["Partido"]
        mandato = n.get("Mandato") or r["Mandato"]
        situacao = n.get("Situação") or r["Situação"]
        for rot, a, b in (("Partido", r["Partido"], partido), ("Mandato", r["Mandato"], mandato)):
            if norm(a).replace('–','-') != norm(b).replace('–','-'):
                pend["diferencas_notion_csv"].append(f"{nome}: {rot} CSV='{a}' Notion='{b}'")
        cond = condicao(situacao)
        dep = sim_nao(n.get("Deputado federal atualmente?")) if cond == "novo" else None
        if cond == "novo" and dep is None:
            pend["deputado_vazio"].append(nome)
        bio = n.get("Biografia") or None
        if not bio:
            pend["sem_biografia"].append(nome)
        s = slug(nome)
        if not (FOTOS / f"{s}.jpg").exists():
            pend["foto_faltando"].append(nome)
        sx = sexo_atual.get((norm(nome), uf))
        if sx:
            sexo = "F" if sx.lower().startswith("f") else "M"
        else:
            sexo = "F" if nome in MULHERES_NOVAS else "M"
            if sexo == "F":
                pend["sexo_inferido"].append(nome)
        registros.append({
            "slug": s,
            "nome": nome,
            "uf": uf,
            "regiao": REGIAO_DA_UF[uf],
            "partido": partido,
            "mandato": mandato.replace("-", "–"),
            "condicao": cond,
            "deputado": dep,
            "obs": situacao if cond == "suplente" else None,
            "sexo": sexo,
            "foto": f"fotos/{s}.jpg",
            "biografia": bio,
        })
    registros.sort(key=lambda x: norm(x["nome"]))
    json.dump(registros, open(DATA / "senadores.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    from collections import Counter
    print(f"registros: {len(registros)}")
    print("condição:", dict(Counter(x["condicao"] for x in registros)))
    print("mulheres:", sum(1 for x in registros if x["sexo"] == "F"))
    print("partidos:", dict(Counter(x["partido"] for x in registros).most_common()))
    print("deputado entre os novos:", dict(Counter(x["deputado"] for x in registros if x["condicao"] == "novo")))
    for k, v in pend.items():
        print(f"\n[{k}] {len(v)}" + (" (mulheres atribuídas pelo nome, já conferidas)" if k == "sexo_inferido" else ""))
        for item in v:
            print("  -", item)


if __name__ == "__main__":
    main()
