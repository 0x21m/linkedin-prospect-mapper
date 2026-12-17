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
- **Profundidade**: quantas páginas varrer (comece com 10; ofereça mais depois).
- Se bebidas, consultorias, autônomos etc. contam como "setor". Decida isso com o usuário e registre; casos de borda vão para "quase aderentes".

Confirme o alvo em uma linha antes de começar.

## 2. Login

Abra `https://www.linkedin.com/login` no navegador do app (`mcp__Claude_Browser__navigate`) e peça que o usuário entre sozinho. Nunca digite e-mail, senha ou códigos. Se aparecer verificação ou captcha, o usuário resolve.

## 3. Varredura

URL da busca: `https://www.linkedin.com/search/results/people/?keywords=<cargo codificado>&page=<N>`. Não é preciso usar os filtros do LinkedIn; a busca por palavra-chave já devolve resultados e o filtro de local é aplicado depois, nos dados.

Para cada página: navegue e rode `scripts/extract_page.js` com `javascript_tool` (ele lê `page` da URL, extrai os cards e acumula tudo em `localStorage.__all`, que persiste entre páginas do mesmo domínio). Use `browser_batch` com várias páginas por chamada (5 por vez funciona bem). Por que JS e não texto da página: devolve link do perfil, local e empresa já separados, e evita transcrever resultado na conversa. O usuário já pediu para não reescrever o que você vê na tela, então não resuma página por página.

Ritmo humano: o próprio `extract_page.js` espera antes de ler, em média 5 s com desvio padrão de 0,75 s (limitado a 2,5–7,5 s) e, em cerca de 1 a cada 8 páginas, uma pausa extra de 6–12,5 s. Isso é aproximadamente o dobro do ritmo original, com variação aleatória para não parecer cadência de máquina. Ao abrir perfis individuais para verificar casos incertos, faça o mesmo: antes de ler cada perfil, rode `await new Promise(r=>setTimeout(r, 5000 + 750*Math.sqrt(-2*Math.log(1-Math.random()))*Math.cos(2*Math.PI*Math.random())))` (limite 2,5–7,5 s na prática) e não abra perfis em sequência sem essa pausa. Não encurte as pausas para ganhar tempo.

Cuidados com o extrator:
- Os cards são `div[role=listitem]`, não `li`.
- O campo `loc` é a linha de localização; não filtre cidade pelo `head`, que às vezes cita cidade sem a pessoa morar lá.
- Algumas páginas têm 9 cards ou menos; isso é normal.

## 4. Filtrar e verificar

1. Filtre por cidade usando `loc`.
2. Por setor, olhe `cur` (empresa atual) e `head`. Aplique gênero pelo primeiro nome, se pedido.
3. **Verifique os incertos** abrindo o perfil e lendo com `get_page_text` (limite ~1800 caracteres): empresa sem setor óbvio, `cur` vazio, consultores. Confirme o setor pelo que a empresa vende (posts, "Sobre").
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
- `all` leva **todos** os perfis varridos (não só os de Curitiba, etc.), em ordem de página: é o ambiente de triagem manual, recolhido por padrão e com busca por texto. Gere-o a partir de `localStorage.__all` (veja abaixo).
- O resumo (`__SUMMARY__`) diz quantas páginas e perfis foram varridos e quantos passam em cada filtro.

Para tirar os dados do navegador, rode no `javascript_tool`: `JSON.stringify(Object.entries(JSON.parse(localStorage.__all)).flatMap(([p,v])=>v.map(x=>({n:x.name,h:x.head,c:x.cur,l:x.loc,u:x.h,pg:+p}))))`. Se o retorno for grande, grave em arquivo e monte o HTML com um script em vez de colar tudo na chamada de publicação.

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
