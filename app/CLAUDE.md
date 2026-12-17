# Prospect

App de triagem de prospecção: cada **Projeto** é uma busca de LinkedIn mapeada pela skill `linkedin-prospect-mapper`. Uso diário, **celular primeiro**, bom também no computador. Modo de design: **Operate** (a pessoa conclui uma tarefa: leitura rápida, consistência e precisão valem mais que expressão).

- **Um pacote só, de código aberto.** Skill e app são o mesmo repositório: na raiz ficam o `SKILL.md`, os scripts, o app pronto (`assets/app/`, `assets/cloud/`) e o `README.md` para leigos; aqui em `app/` fica o código. O `.skill` é o próprio repositório zipado.
  - Depois de mudar o app ou o Worker: `npm run skill:app` (gera as duas versões e o Worker em `../assets/`), testes, varredura de dados reais em `../assets/`, commit e `npm run skill:pack` (gera `linkedin-prospect-mapper.skill` na raiz a partir do último commit; o que está fora do git, como `dev-data/`, nunca entra).
  - Nada de conta pessoal no repositório (endereços, ids de conta, banco ou Access, e-mails, slugs de artefato): cada pessoa configura o próprio ambiente.
- Três formas, um formato: artefato do Claude, computador e Cloudflare trocam dados pelo backup (Mais › Levar para outro lugar; `toBackup`/`mergeBackup` em `src/lib/core.ts`). Importar nunca apaga: perfil marcado vence cópia intocada; entre dois marcados, o `updated_at` mais recente. O pedido de varredura diz à skill o destino (`skillPrompt`). Todo acesso a dados passa por `src/lib/repo.ts`; `npm run dev` usa PGlite local.
- Cloudflare: um Worker (`worker/index.ts`) entrega o app e a API `/api/*` sobre o banco D1 `prospect` (tabela `docs` de documentos JSON, `migrations/`), atrás do Cloudflare Access (só e-mails liberados, código por e-mail). Outro aparelho vê mudanças ao voltar para o app ou em até 15 s (`src/lib/repo-cloud.ts`).
  - Publicar e atualizar: pelo conector do Cloudflare com `../references/cloudflare.md` (não usa o wrangler), ou `npm run deploy` com `wrangler.jsonc` preenchido. Testar local: `npm run dev:cloud` (D1 local, sem Access só em `localhost` via `.dev.vars`). Nunca use um banco de produção para teste.
- Dados de perfis são pesquisa privada: ficam em `dev-data/` (fora do git) e no D1 atrás do Access, nunca no código nem no build (varra `../assets/` antes de cada commit). Para exemplos, prints e testes, use a pesquisa inventada de `../exemplo/`.
- Toda ação que muda dados passa por `src/lib/ops.ts`: pergunta antes (`src/lib/confirm.tsx`) e mostra Desfazer. A tela e o perfil aberto vivem no endereço (`src/lib/route.ts`), para o voltar do sistema e o recarregar funcionarem. Endereço é sempre um nome simples (`#shortlist`, `#perfil`) e só é escrito quando a pessoa navega: abrir a página e reagir a `hashchange` apenas leem (o Claude também mexe no hash do artefato; escrever ao abrir fez o artefato parar de abrir). Qual perfil está aberto fica fora do link (privacidade). Se o app não desenhar, `index.html` mostra o motivo na tela. O build usa caminhos relativos (`base: "./"` no `vite.config.ts`): com `/assets/...` o artefato não carregava o CSS.
- Visual: `DESIGN.md` (gerado do código; nomes são proposta).

## Skills: quando usar cada uma

**Construir ou mudar uma tela**
1. Referência antes de desenhar: telas de apps reais no Mobbin (`search_screens`, `search_flows`) e componentes no 21st (`find`). Leve a estrutura, mantenha os tokens daqui.
2. `shadcn` para compor com o que já está em `src/components/ui` (estilo base-nova, Base UI, prop `render`).
3. `impeccable shape` para planejar uma tela nova antes do código; `impeccable` no resto do trabalho visual.
4. `mobile-native` em toda tela: campo com 16 px, áreas seguras, `100dvh`, toque.
5. Movimento: `animate` para uma animação, `choreograph` para vários elementos juntos, `gestures` + `apple-design` para deslizar, gavetas e sheets, `emil-design-eng` para estados de toque, origem de popover e polimento.
6. `design:ux-copy` para avisos, confirmações e estados vazios, em português.
7. Nova direção visual (cores, tipografia, identidade): `21st-ui-explore` ou `frontend-design`, mostrando opções antes de aplicar.

**Revisão visual**: antes de atualizar o artefato com mudança de tela, e sempre que o usuário pedir. Passos, nesta ordem:
1. Contexto: se não existir `DESIGN.md`, rode `impeccable document` uma vez para criá-lo; as revisões leem esse arquivo.
2. Prints das telas mudadas em 375×812 e 1280×800, tema claro e escuro, com os estados (vazio, carregando, erro, item na lixeira). Tire com `agent-browser` (seção QA).
3. `break-ui` nas telas mudadas: nome enorme, sem empresa, 0 perfis, 500 perfis.
4. `impeccable critique` sobre os prints: hierarquia, clareza, estética.
5. `emil-design-eng` nos componentes mudados: toque, transições, detalhes.
6. `web-design-guidelines` e a ferramenta `check` do 21st nos arquivos mudados (achados com arquivo:linha).
7. Entregue uma lista só, ordenada por gravidade (quebra > confunde > feio > detalhe), cada item com a correção proposta. O usuário escolhe o que entra; depois de corrigir, refaça os prints.
8. Feche dizendo o que só o iPhone de verdade confirma (zoom, notch, gesto).

**Skills que só o usuário chama** (com `/nome`), para sugerir na hora certa:
- `/review-animations`: crítica rigorosa de movimento, depois de mexer em animações.
- `/ui-taste` ou `/ios-design`: segunda opinião estética, ou pelo guia da Apple para iPhone.
- `/prototype`: várias versões de uma peça lado a lado para escolher.
- `/learn-taste`: transforma as correções de design do usuário em regras no `DESIGN.md`.

**Fora da interface**
- Lógica nova (`src/lib`): `tdd`, com teste em vitest.
- Navegar no app e fazer QA: seção abaixo.
- Fase 2 (trocar o repo): `codebase-design`. Fase 3: `supabase` e `supabase-postgres-best-practices`.
- Antes de commit: `ponytail-review`.

## Navegar e fazer QA

- **`agent-browser`** (CLI instalada) é o padrão para QA e prints. Antes do primeiro comando, `agent-browser skills get core`; para caçar bugs, `agent-browser skills get dogfood` (relatório com passos e prints de cada achado).
  - Sessão própria em todo comando: `agent-browser session id --scope worktree --prefix prospect-qa`, depois `--session <nome>`; feche com `close` no fim.
  - Celular: `set device "iPhone 15"`. Tema: `set media dark` ou `light`. Também `set media reduced-motion` e `set offline on`.
  - É outro navegador, com cópia própria dos dados de `dev-data/`: decidir, apagar e esvaziar a lixeira ali não mexe na lista do usuário.
  - Prefira `snapshot -i` (árvore com refs `@eN`) para checar e agir; print só para o visual.
- **Navegador embutido** (painel do app): quando o usuário precisa ver ao vivo. Os dados ali são os do usuário, então teste ação destrutiva só no `agent-browser`.
- **Teste que fica no repositório**: `playwright-best-practices`, com `@playwright/test` (instalado) para os fluxos principais e `toHaveScreenshot` para regressão visual. `webapp-testing` para um script avulso.
- Fora, por decisão: `gstack` (84 skills, pesado), Momentic, Browserbase e Meticulous (serviços pagos em nuvem), `argent` e `agent-device` (apps nativos em simulador).

## Armadilha do navegador embutido

Com o painel do navegador oculto, o `requestAnimationFrame` para: diálogos e menus não terminam de fechar e cobrem a tela. Mostre o painel antes dos prints ou recarregue a página. Isso não é bug do app.
