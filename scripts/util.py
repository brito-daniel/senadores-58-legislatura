"""Funções compartilhadas pelos scripts do projeto."""
import re
import unicodedata

# Nomes cujo arquivo de foto não segue o slug padrão.
EXCECOES_SLUG = {
    "Evair de Melo": "evair_melo",
}


def slug(nome: str) -> str:
    if nome in EXCECOES_SLUG:
        return EXCECOES_SLUG[nome]
    s = unicodedata.normalize("NFD", nome.lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    s = re.sub(r"[^a-z0-9]+", "_", s).strip("_")
    return s
