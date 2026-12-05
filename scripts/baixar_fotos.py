"""Baixa as fotos oficiais do Senado dos senadores que já têm cadastro.

Lê a coluna Foto de data/senadores_proxima_legislatura.csv (URL do Senado) e salva
em fotos/<slug>.jpg. Pula o que já existir. Uso: python3 scripts/baixar_fotos.py
"""
import csv
import sys
import time
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from util import slug

RAIZ = Path(__file__).resolve().parent.parent
CSV_PATH = RAIZ / "data" / "senadores_proxima_legislatura.csv"
FOTOS = RAIZ / "fotos"


def main():
    linhas = list(csv.DictReader(open(CSV_PATH, encoding="utf-8-sig"), delimiter=";"))
    ok = pulou = 0
    falhas = []
    for r in linhas:
        url = r["Foto"].strip()
        if not url:
            continue
        destino = FOTOS / f"{slug(r['Senador'])}.jpg"
        if destino.exists():
            pulou += 1
            continue
        url = url.replace("http://", "https://")
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=30) as resp:
                destino.write_bytes(resp.read())
            ok += 1
        except Exception as e:  # noqa: BLE001
            falhas.append((r["Senador"], str(e)))
        time.sleep(0.3)
    print(f"baixadas: {ok} | já existiam: {pulou} | falhas: {len(falhas)}")
    for n, e in falhas:
        print("  FALHA", n, e)


if __name__ == "__main__":
    main()
