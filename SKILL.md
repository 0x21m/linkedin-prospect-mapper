---
name: linkedin-prospect-mapper
description: Mapeia profissionais de um cargo no LinkedIn (ex. gerente de marketing, diretor financeiro, head de RH) navegando as páginas da busca no navegador do app, filtrando por cidade, setor e gênero, e entregando um artefato com cards selecionáveis (shortlist), tag "Especial" para quem merece atenção e uma lista oculta com todos os perfis mapeados para triagem manual. Também cria e alimenta o app Prospect (triagem diária), que roda como artefato do Claude, no computador ou no Cloudflare, com dados que passam de um para outro. Use sempre que o usuário pedir para pesquisar, prospectar, mapear, listar ou montar shortlist de pessoas em um cargo no LinkedIn, ou para abrir, criar ou gravar no app Prospect, mesmo que não diga "skill", "mapeamento" ou "artefato".
---

# LinkedIn Prospect Mapper

Transforma uma busca de pessoas no LinkedIn em uma shortlist que o usuário seleciona num artefato. O valor está em três coisas: delimitar bem o alvo antes de varrer, mostrar só quem é aderente (sem despejar a lista), e guardar TODOS os perfis varridos numa lista oculta para o usuário fazer triagem manual depois.

## 1. Delimitar o alvo (conversar antes de varrer)

Pergunte, de forma curta, só o que faltar:

- **Cargo** e variações aceitas (ex. "gerente de marketing"; vale "head", "coordenador"?).
- **Localização** (cidade/estado).
- **Especificidade**: setor ou segmento (ex. alimentício), porte, tipo de empresa.
- **Gênero**, se o usuário quiser filtrar. Avise que o LinkedIn não informa gênero: você deduz pelo nome, pode errar, e ele deve conferir.
- **Profundidade**: quantas páginas varrer (comece com 10; ofereça mais depois). O teto é 50 páginas por dia e 200 por mês, contando os perfis abertos para conferir (etapa 3). Projeto maior se divide em dias.
- Se bebidas, consultorias, autônomos etc. contam como "setor". Decida isso com o usuário e registre; casos de borda vão para "quase aderentes".

Confirme o alvo em uma linha antes de começar.

## 2. Login

Abra `https://www.linkedin.com/login` no navegador do app (`mcp__Claude_Browser__navigate`) e peça que o usuário entre sozinho. Nunca digite e-mail, senha ou códigos. Se aparecer verificação ou captcha, o usuário resolve.

## 3. Varredura

URL da busca: `https://www.linkedin.com/search/results/people/?keywords=<cargo codificado>&page=<N>`. Não é preciso usar os filtros do LinkedIn; a busca por palavra-chave já devolve resultados e o filtro de local é aplicado depois, nos dados.

**Limites e ritmo: 50 páginas por dia, 200 por mês, espalhadas no tempo.** Cada página aberta no LinkedIn conta uma, seja de busca ou de perfil. O motivo: o LinkedIn bloqueia contas que leem muitas páginas em pouco tempo, e a conta gratuita tem uma cota mensal de buscas. Uma varredura de 205 páginas em 36 minutos caiu em verificação de segurança e perdeu tudo o que tinha lido.
- **Antes de abrir cada página**, rode `node scripts/limite.mjs abrir`, com tempo limite de 10 minutos (600000 ms) na ferramenta de terminal. O script:
  - espera a vez: de 1 a 2,5 min entre páginas e, a cada 5 a 8 páginas, uma pausa de 5 a 9 min;
  - conta a página no disco;
  - responde `ok`. Só então navegue.

  Se ele responder `PARAR`, não abra a página: grave o que tem e diga o motivo ao usuário.
- 50 páginas levam umas 2 horas. Avise o usuário antes e peça para ele não usar o navegador do app nesse tempo.
- O contador fica no disco (`~/.linkedin-prospect-mapper/uso.json`) e sobrevive quando o LinkedIn derruba a sessão e limpa o navegador. A trava vale para todo mundo: nunca edite, apague nem contorne esse arquivo, nunca mude os limites dos scripts e nunca abra uma página sem o `limite.mjs`. Só o próprio usuário decide mexer nisso.
- Antes de começar, rode `node scripts/limite.mjs` para ver o uso de hoje e do mês, e combine o plano com o usuário dentro do que resta. Exemplo: 3 buscas de 10 páginas e até 20 perfis abertos para conferir.
- Quando um limite chegar, entregue o parcial e combine a continuação: no dia seguinte, ou no dia 1º se for o limite do mês.
- No começo de um projeto novo, rode `localStorage.removeItem('__prospect')`, para não misturar pessoas de outro projeto. O `__prospect_dia` é uma segunda trava, dentro do navegador: não mexa nele.

Para cada página, uma de cada vez: rode `limite.mjs abrir`, navegue e rode `scripts/extract_page.js` com `javascript_tool`. Por que JS e não o texto da página: o script devolve link, local e empresa já separados, e evita transcrever resultados na conversa. O usuário pediu para você não reescrever o que vê na tela, então não resuma página por página.

O script responde de três jeitos:
- **Busca:** `{lidos, novos, total, hoje, restam}`. Ele guarda cada pessoa uma vez, pelo link, em `localStorage.__prospect`, já no formato `all` da etapa 5. O campo `q` diz em qual busca a pessoa apareceu primeiro.
- **Perfil:** `{texto, hoje, restam}`, com o começo do perfil (etapa 4).
- **`{parar}`:** o LinkedIn pediu verificação ou login, avisou de limite de uso, ou o limite do dia chegou.

**Recebeu `parar`? Pare na hora.**
1. Não abra mais nenhuma página.
2. Rode `node scripts/limite.mjs parar "<motivo>"`. Ele encerra o dia no disco, para a trava valer mesmo depois de um novo login.
3. Grave em disco o que tem (veja abaixo).
4. Diga ao usuário o motivo. Se for verificação, avise que é ele quem resolve, no navegador.

A varredura só volta no dia seguinte.

Uma página com `lidos: 0` quer dizer que a busca acabou: siga para a próxima. Se isso acontecer na página 1, pare e avise.

**Grave em disco ao fim de cada busca.** Ao pedir verificação, o LinkedIn pode limpar o armazenamento do navegador, e com ele tudo o que foi lido.
1. Ao terminar cada busca, e a cada 10 páginas numa busca longa, rode `JSON.stringify(Object.values(JSON.parse(localStorage.__prospect||'{}')).filter(p=>p.q==='<texto da busca>'))`.
2. Grave o resultado em `<pasta de trabalho>/busca-<N>.json`.
3. No fim, `node scripts/juntar.mjs <pasta de trabalho>` junta tudo em `todos.json`, sem repetir perfil.

Ritmo humano: além do intervalo do `limite.mjs`, o próprio `extract_page.js` espera antes de ler, em média 5 s com desvio padrão de 0,75 s (limitado a 2,5–7,5 s) e, em cerca de 1 a cada 8 páginas, uma pausa extra de 6–12,5 s. A variação aleatória evita cadência de máquina, e as mesmas pausas valem para os perfis. Não encurte nenhuma pausa para ganhar tempo.

Cuidados com o extrator:
- Os cards são `div[role=listitem]`, não `li`.
- O campo `l` é a linha de localização. Não filtre cidade pelo `h` (headline), que às vezes cita uma cidade onde a pessoa não mora.
- Algumas páginas têm 9 cards ou menos, e isso é normal.

## 4. Filtrar e verificar

1. Filtre por cidade usando `l`.
2. Por setor, olhe `c` (empresa atual) e `h`. Aplique gênero pelo primeiro nome, se pedido.
3. **Verifique os incertos:** empresa sem setor óbvio, `c` vazio, consultores. Abra o perfil e rode `scripts/extract_page.js`, que devolve o começo do perfil em `texto`. Cada perfil aberto conta no limite do dia. Confirme o setor pelo que a empresa vende (posts, "Sobre").
4. Classifique:
   - **Aderente**: cargo, local, setor e gênero confirmados. Marque **Especial** (★) quem merece foco: setor e cargo batem direto, experiência forte no segmento, empresa-alvo.
   - **Quase aderente**: cumpre local e gênero mas o setor não se confirma (ou é borda combinada com o usuário). Diga o porquê em uma frase.
   - Descartados (outra cidade, outro setor claro) ficam só na lista oculta.

Seja honesto sobre incerteza (gênero deduzido, setor não confirmado). Não envie pedidos de conexão nem mensagens: este fluxo só lê.

## 5. Artefato

Use `assets/shortlist-template.html`. Copie para a pasta de trabalho, substitua `__DATA__` por um JSON e `__TITLE__`/`__SUMMARY__` pelos textos, e publique com o fluxo normal de artefatos (chame `guide` com topic `pages` antes da primeira publicação da sessão).

Formato dos dados:

```json
{
  "fit": [
    {"n":"Nome","h":"headline","c":"Empresa","u":"https://www.linkedin.com/in/...","pg":11,
     "tier":"ok","star":true,"why":"1-2 frases do motivo"}
  ],
  "all": [
    {"n":"Nome","h":"headline","c":"empresa atual","l":"local","u":"url","pg":1}
  ]
}
```

- `tier` é `"ok"` (aderente) ou `"near"` (quase). `star` só em quem merece atenção especial.
- `all` leva **todos** os perfis varridos (não só os de Curitiba, etc.), em ordem de página: é o ambiente de triagem manual, recolhido por padrão e com busca por texto. Use o `todos.json` do `scripts/juntar.mjs` (etapa 3), que já está nesse formato; o campo `q` a mais é ignorado.
- O resumo (`__SUMMARY__`) diz quantas páginas e perfis foram varridos e quantos passam em cada filtro.

Monte o HTML com um script que lê os arquivos, em vez de colar os dados na chamada de publicação.

Armadilhas do template (já resolvidas nele, mantenha ao editar): fotos remotas do LinkedIn não carregam no artefato, por isso os cards usam iniciais; não aninhe `${}` dentro de strings entre aspas simples, pois quebra o script e deixa a página em branco. Depois de publicar, sempre abra o link no navegador do app e confirme que os cards aparecem antes de dizer que está pronto.

## 6. Fechamento

Diga em poucas linhas: o link do artefato, quantos aderentes/quase aderentes, o que ficou incerto (gênero deduzido, setores não confirmados), que nada foi enviado, e ofereça varrer mais páginas (o mesmo artefato pode ser atualizado com `edit_version` ou republicado com os dados novos).

## 7. App Prospect: artefato, computador ou Cloudflare

O app Prospect é onde a pessoa faz a triagem do dia a dia (etapas, especiais, anotações, lixeira). O mesmo app roda em três lugares, com o mesmo formato de dados:

- **Artefato do Claude**: o mais simples, e o padrão para quem não é técnico. Cada pessoa tem o seu, com banco que só ela lê e escreve.
- **Computador**: os arquivos de `assets/app/` servidos por um servidor local (ex. `npx serve assets/app`). Os dados ficam no navegador daquele computador.

Quando a pessoa perguntar como instalar, configurar ou usar a skill e o app, explique com o `README.md`, em linguagem simples. A pesquisa inventada `exemplo/pesquisa-exemplo.json` serve para testar o app sem LinkedIn.

O app já vem pronto em `assets/`: nunca o reconstrua nem o reescreva para atender um pedido de uso. O código-fonte está em `app/` (veja `app/CLAUDE.md`) e só entra quando o usuário pedir para mudar o próprio app.
- **Cloudflare**: um link próprio (`prospect.<subdomínio>.workers.dev`) atrás do Cloudflare Access (só e-mails liberados) e um banco D1 chamado `prospect`. Para publicar ou atualizar, só quando o usuário pedir, siga `references/cloudflare.md`: ele usa o kit de `assets/cloud/` e o conector do Cloudflare.

Os dados passam de um lugar para outro pelo **backup** do app: em Mais › Levar para outro lugar, "Copiar backup" (ou "Baixar backup") num lugar e "Colar backup" (ou "Importar arquivo") no outro. Importar nunca apaga: entra o que falta e fica a versão mais recente de cada perfil. Quando o usuário pedir para mudar de lugar, ensine esse caminho.

### 7.1 Achar ou criar o artefato do app

1. Procure entre os artefatos do usuário um com o título "Prospect · Projetos de prospecção" (`list_artifacts` com query "Prospect"). Achou: é o app dele. Guarde o slug.
2. Não achou: crie a partir de `assets/app/`.
   - Publique os arquivos de lá a partir do disco (`publish_files`): `index.html` e `vite.svg` na raiz e cada arquivo da pasta `assets/` com `as` igual ao caminho relativo (ex. `assets/index-….js`). Título "Prospect · Projetos de prospecção", ícone "Users".
   - Depois declare o banco, só da dona: `declare_capabilities` com `{"db":{"rules":[{"path":"","read":"owner","write":"owner"}]}}`.
   - Abra o link e confira que aparece "Nenhum projeto ainda". Na conversa, diga que o app foi criado, nunca "publicado".
3. Sem ferramenta que publique a partir de arquivos, não cole o app (cerca de 1 MB) na conversa. Explique que a primeira criação precisa do app Claude no computador e, enquanto isso, entregue a shortlist da etapa 5.

### 7.2 Gravar a varredura no app

Faça quando o usuário pedir ou quando o pedido vier do app. O fim do pedido diz o destino:
- "grava o resultado no projeto … no artefato (id …)": artefato;
- "… no Cloudflare (id …)": Cloudflare;
- "me entrega o JSON …": computador.

1. Acrescente `meta` ao JSON da etapa 5: `{"id":"<id do projeto>","title":"<nome>","role":"…","location":"…","sector":"…","gender":"…","pages":N,"summary":"<o mesmo __SUMMARY__>"}`. Sem id no pedido, crie um curto em minúsculas com hífens (ex. `gm-curitiba-alimenticio`).
2. Grave o JSON num arquivo e rode `node scripts/app_ops.mjs <dados.json> <pasta>`. Ele gera, com a mesma regra de ids da importação do app:
   - `project.json` e `profiles-N.json` (lotes de 50), para o artefato;
   - `d1.sql`, para o Cloudflare.
3. Grave no destino:
   - **Artefato** (slug da 7.1):
     1. Veja se o projeto já tem perfis: `db_query` em `profiles` com `project_id == <id>`, limite 1. Se tiver, use o plano B, porque os lotes usam `set`, que apagaria etapas, estrelas e lixeira que o usuário já marcou.
     2. Projeto: `db_get` em `projects/<id>`. Se existir (criado no app), faça `db_write` `merge` só com `summary`, `profile_count` e `updated_at`, com o `ifVersion` lido. Se não existir, `set` com o `data` de `project.json`.
     3. Perfis: um `db_write` por arquivo `profiles-N.json`, um de cada vez, com `idempotencyKey` próprio por lote e 2 s entre chamadas.
     4. Confira com `db_query` (contagem por `project_id`).
   - **Cloudflare** (precisa do conector do Cloudflare na conta onde o app foi publicado): ache o banco D1 `prospect` (`GET /accounts/{id}/d1/database?name=prospect`) e importe `d1.sql` pela API de importação, para os dados não passarem pela conversa:
     1. `POST …/d1/database/<uuid>/import` com `{"action":"init","etag":"<md5 do arquivo>"}`;
     2. envie o arquivo para o `upload_url` devolvido com `curl -X PUT --data-binary @d1.sql "<upload_url>"`;
     3. `{"action":"ingest","etag":…,"filename":…}`, e depois `{"action":"poll","current_bookmark":…}` até `complete`.

     O `d1.sql` só acrescenta perfis novos e atualiza resumo e contagem do projeto: o que o usuário já marcou fica. Confira a contagem com uma query.
   - **Computador, ou plano B**: entregue o arquivo JSON (com `meta.id`) e peça para o usuário usar "Importar arquivo" (Mais › Levar para outro lugar) ou "Importar JSON" no menu do projeto. A importação mantém o que ele já marcou.
4. Diga ao usuário que é só abrir o app: os perfis novos aparecem em Triagem › Não vistos. No Cloudflare, aparecem em até 15 s.
