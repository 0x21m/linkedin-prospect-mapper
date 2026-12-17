---
name: Prospect
description: Ferramenta diária de triagem de prospecção, celular primeiro.
colors:
  ink: "oklch(0.145 0 0)"
  paper: "oklch(1 0 0)"
  graphite: "oklch(0.205 0 0)"
  mist: "oklch(0.97 0 0)"
  quiet-text: "oklch(0.556 0 0)"
  hairline: "oklch(0.922 0 0)"
  warning-red: "oklch(0.577 0.245 27.325)"
  stage-shortlist: "#0ea5e9"
  stage-contatar: "#f59e0b"
  stage-conversa: "#10b981"
  stage-descartado: "#f43f5e"
typography:
  title:
    fontFamily: "Geist Variable, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Geist Variable, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Geist Variable, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  label:
    fontFamily: "Geist Variable, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 500
  badge:
    fontFamily: "Geist Variable, sans-serif"
    fontSize: "0.625rem"
    fontWeight: 500
rounded:
  md: "8px"
  lg: "10px"
  xl: "14px"
  2xl: "18px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
components:
  button-primary:
    backgroundColor: "{colors.graphite}"
    textColor: "{colors.paper}"
    rounded: "{rounded.lg}"
    height: "36px"
  button-touch:
    rounded: "{rounded.lg}"
    height: "44px"
  chip-active:
    backgroundColor: "{colors.graphite}"
    textColor: "{colors.paper}"
    rounded: "{rounded.full}"
    height: "36px"
  chip:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    height: "36px"
  dock:
    rounded: "{rounded.2xl}"
    padding: "4px"
---

<!-- Gerado a partir do código em 17/12/2026. Os nomes (North Star, cores) são proposta: troque à vontade. -->

# Design System: Prospect

## Overview

**Creative North Star: "A caderneta do recrutador"**

Uma ferramenta de trabalho para decidir rápido sobre pessoas: abrir, ler, decidir, seguir. Tudo é neutro (tons de cinza do shadcn base-nova, fonte Geist), para que a única cor na tela seja informação: a etapa do funil de cada perfil. Densidade de lista de e-mail no computador; no celular, alvos de toque grandes e as ações na área do polegar.

O app tem dois corpos com a mesma alma. No celular: header com o projeto, conteúdo, e um Dock flutuante com cinco seções; o perfil empilha por cima e esconde o Dock. No computador: header global e três colunas (navegação, lista, perfil), com teclado para tudo.

**Key Characteristics:**
- Neutro por padrão; cor só para etapa, aviso destrutivo e foco.
- Toda ação que muda dados pede confirmação e oferece Desfazer.
- Celular primeiro: 44 px de toque, campos com 16 px, áreas seguras, `100dvh`.
- Movimento curto e funcional (até ~250 ms), nunca decorativo.

## Colors

Paleta acromática com quatro pontos de cor reservados às etapas do funil.

### Primary
- **Grafite** (graphite): botões principais, chip ativo, item ativo do Dock no tema claro. No escuro inverte para quase branco.

### Neutral
- **Tinta** (ink): texto principal e fundo do tema escuro.
- **Papel** (paper): fundo do tema claro, cartões.
- **Névoa** (mist): fundos de hover, item ativo, superfícies secundárias.
- **Texto quieto** (quiet-text): metadados, contagens, descrições.
- **Fio** (hairline): bordas e divisórias de 1 px.

### Etapas (status)
- **Shortlist** azul-céu, **Contatar** âmbar, **Em conversa** esmeralda, **Descartado** rosa: só como ponto de 8 px (`StageDot`) ao lado do nome da etapa.
- **Vermelho de aviso** (warning-red): só em ação destrutiva (lixeira, excluir para sempre).

**The Color Is Data Rule.** Cor nunca enfeita: se algo tem cor, ela diz a etapa ou o perigo.

## Typography

**Fonte:** Geist Variable (com sans-serif do sistema).

**Character:** técnica e calma; peso 600 com tracking levemente fechado nos títulos, 400 no corpo.

### Hierarchy
- **Title** (600, 1.5rem, tracking -0.025em): título das telas do celular (Atividade, Mais, Lixeira).
- **Headline** (600, 1.125rem): nome do perfil, título da lista no computador.
- **Body** (400, 0.875rem): linhas da lista, análise, anotações. Campos de texto sobem para 16 px no celular.
- **Label** (500, 0.6875rem = 11 px, maiúsculas): cabeçalhos de seção ("TRIAGEM", "FUNIL", "ANÁLISE") e rótulos do Dock.
- **Badge** (500, 0.625rem = 10 px): só o número do selo sobre um ícone do Dock. Nenhum texto de leitura abaixo de 11 px.

**The Tabular Numbers Rule.** Toda contagem usa `tabular-nums`, para os números não dançarem quando mudam.

## Layout

- **Celular (< 1024 px):** coluna única em `100dvh` com `pt-safe`; header de 56 px; faixa de chips (só os 4 da aba atual); conteúdo com rolagem própria; Dock com margem de 12 px e respeito a `env(safe-area-inset-bottom)`. Perfil aberto substitui o conteúdo e esconde o Dock.
- **Computador (≥ 1024 px):** header global; três painéis redimensionáveis (19% / 34% / 47%) dentro de um contêiner com borda e raio 14 px.
- **Ritmo:** múltiplos de 4 px; respiro padrão de 12 px nas bordas.

## Elevation & Depth

Plano por padrão, com profundidade por camadas tonais e bordas de 1 px. Sombra só no que flutua: Dock (`shadow-lg/5` com desfoque de fundo), avisos e cartões da Triagem rápida. Gavetas e diálogos usam fundo escurecido com desfoque.

**The Flat Until It Floats Rule.** Só ganha sombra o que está por cima de outra coisa.

## Shapes

Cantos suaves (raio base 10 px). Chips e selos são pílulas; Dock e cartões da Triagem rápida usam 18 px; gavetas de baixo têm cantos superiores arredondados e alça.

## Components

### Buttons
- **Shape:** 10 px de raio; 36 px de altura no computador, 44 px ou mais no toque.
- **Principal:** grafite com texto claro. **Outline** para ações secundárias; **ghost** para ícones e itens de lista.
- **Destrutivo:** vermelho de aviso, só para lixeira e exclusão.
- **Toque:** escala 0,97 ao pressionar (Dock, Triagem rápida).

### Chips (visões)
- Pílula de 36 px; ativo em grafite, os outros com borda. Contagem em texto quieto, `tabular-nums`. Etapas levam o ponto de cor.

### Navigation
- **Dock (celular):** 5 itens fixos (Triagem, Funil, Buscar, Atividade, Mais), ícone de 20 px e rótulo sempre visível de 11 px; ativo com fundo névoa. Selo na Triagem com os aderentes ainda não abertos.
- **Barra lateral (computador):** seções Triagem, Funil, depois Atividade, Lixeira e Mais; item ativo com fundo névoa.

### Confirmação
- Celular: gaveta de baixo com título em pergunta ("Mover Emilly para Contatar?"), botão de confirmar de 48 px e Cancelar abaixo. Ação sem volta pede deslizar até o fim.
- Computador: diálogo com foco no botão de confirmar (Enter confirma, Esc cancela).

### Signature: Triagem rápida
Baralho de cartões em tela cheia no celular: arrastar para a direita manda para a Shortlist, para a esquerda descarta. O gesto é a decisão (sem confirmação), com Desfazer sempre à mão.

## Do's and Don'ts

### Do:
- **Do** escrever confirmações como pergunta com o nome da pessoa e o destino ("Descartar Ana?").
- **Do** manter toda ação de mudança reversível pelo aviso com Desfazer, ou pelo deslizar até o fim quando não tem volta.
- **Do** usar frases sem gênero nos avisos ("voltou da lixeira", "→ Descartado"): a pessoa da lista pode ser de qualquer gênero.

### Don't:
- **Don't** usar cor fora das etapas e do aviso destrutivo.
- **Don't** esconder o rótulo dos itens do Dock.
- **Don't** pôr nome ou link de perfil real no código ou no build: dados ficam em `dev-data/` e no banco do artefato.
