# Senadores da 58ª Legislatura (2027–2031)

Site estático com os 81 senadores que ocupam o Senado Federal a partir de 1º de fevereiro de 2027. Duas visões:

- **Composição:** bancada por partido (gráfico de plenário e barras), novos/reeleitos/meio de mandato, quantos dos novos são deputados federais e bancada feminina.
- **Senadores:** lista por partido, UF (separada por região) ou bancada feminina, com página de perfil e biografia.

Design: [design system](../design_system) do projeto (cópia em `css/ds/`).

## Rodando localmente

```
python3 -m http.server 8124
```

Depois acesse `http://localhost:8124`. (O site usa módulos JS e `fetch`, então precisa de servidor; abrir o arquivo direto não funciona.)

## Dados

| Arquivo | Origem |
|---|---|
| `data/senadores_proxima_legislatura.csv` | Tabela construída a partir do cadastro do Senado e dos resultados de 2026 (Agência Senado) |
| `data/notion_export.json` | Página do Notion "Senadores da próxima legislatura (2027)": biografias, "Deputado federal atualmente?" e ajustes |
| `data/parlamentares_senado.json` | Cadastro do Senado Federal (sexo dos senadores atuais, URL das fotos) |
| `data/senadores.json` | **Gerado** por `scripts/build_dados.py`, é o que o site lê |
| `fotos/<slug>.jpg` | 43 fotos fornecidas e 38 baixadas do Senado (`scripts/baixar_fotos.py`) |

### Atualizar a partir do Notion

1. Busque a página no Notion e salve o resultado em `data/notion_export.json`.
2. Rode `python3 scripts/build_dados.py`. O script lê a página nos dois formatos de lista que o Notion usa, gera `data/senadores.json` e imprime as pendências (biografia vazia, "Deputado federal?" vazio nos novos, foto faltando, sexo atribuído pelo nome).

O sexo dos 43 senadores que ainda não estão no cadastro do Senado é atribuído pelo nome em `scripts/build_dados.py` (`MULHERES_NOVAS`) e foi conferido pelo autor em 04/12/2026. Ao incluir novos nomes, atualize essa lista.
