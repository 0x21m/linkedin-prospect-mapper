# Publicar o app Prospect no Cloudflare

Só quando o usuário pedir, com o conector do Cloudflare ligado na conta onde o app vai morar. Tudo sai pelo conector (`execute` com `cloudflare.request`): não precisa de `wrangler login`, e o login que o wrangler tiver nesta máquina não é tocado.

**Resultado:**
- endereço: `https://prospect.<subdomínio>.workers.dev`;
- quem entra: só e-mails liberados no Cloudflare Access, com código por e-mail e sessão de 30 dias;
- dados: banco D1 `prospect`.

**Kit, em `assets/cloud/`:**
- `app/`: o app em versão Cloudflare;
- `worker.js`: a API dos dados e a conferência do login do Access;
- `schema.sql`: as tabelas.

**Ordem:** o Access fecha o link antes de qualquer dado entrar. Até o passo 5, o Worker responde 403 a toda a API, porque ainda não conhece o time nem o app.

1. **Conta**
   - `GET /accounts` dá o id da conta.
   - `GET /accounts/{id}/workers/subdomain` dá `<subdomínio>`.
   - Se o subdomínio não existir, peça ao usuário para abrir Workers & Pages no painel uma vez.
2. **Banco**
   - Procure com `GET /accounts/{id}/d1/database?name=prospect`. Se não existir, crie com `POST /accounts/{id}/d1/database` `{"name":"prospect"}`.
   - Rode o `schema.sql` com `POST …/d1/database/<uuid>/query` `{"sql":"<conteúdo>"}`. Pode repetir sem estragar nada.
3. **Arquivos do app** (direto do disco, sem passar pela conversa)
   1. `node scripts/cf_assets.mjs manifest` imprime o manifest.
   2. Pelo conector, `POST /accounts/{id}/workers/scripts/prospect/assets-upload-session` `{"manifest":…}` devolve `{jwt, buckets}`. Grave essa resposta num arquivo temporário `sessao.json`.
   3. `node scripts/cf_assets.mjs upload <id> sessao.json` imprime o token final. O `jwt` da sessão só envia estes arquivos e vence em 1 hora.
4. **Worker**
   - Antes, calcule o sha256 de `assets/cloud/worker.js` com node.
   - Pelo conector, envie `PUT /accounts/{id}/workers/scripts/prospect` em multipart com dois campos:
     - `metadata`:
       ```json
       {"main_module":"index.js","compatibility_date":"2026-11-19",
        "bindings":[{"type":"d1","name":"DB","database_id":"<uuid>"},
                    {"type":"plain_text","name":"ACCESS_TEAM","text":"<https://time.cloudflareaccess.com>"},
                    {"type":"plain_text","name":"ACCESS_AUD","text":"<aud>"}],
        "assets":{"jwt":"<token final>","config":{"not_found_handling":"single-page-application","run_worker_first":["/api/*"]}},
        "observability":{"enabled":true}}
       ```
       Na primeira vez, deixe os dois `plain_text` de fora.
     - `index.js`: o texto exato de `worker.js`, como `application/javascript+module`.
   - Dentro da mesma chamada, recalcule o sha256 do texto e não envie se não bater com o do arquivo. É a garantia de que o código não mudou no caminho.
   - Ligue o endereço: `POST …/workers/scripts/prospect/subdomain` `{"enabled":true,"previews_enabled":false}`.
5. **Access**
   1. Time: `GET /accounts/{id}/access/organizations` dá o `auth_domain`. Sem organização, peça ao usuário para abrir Zero Trust no painel uma vez, no plano grátis, e escolher o nome do time.
   2. Login por código: em `GET …/access/identity_providers`, use o de tipo `onetimepin`. Se não houver, crie `{"name":"Código por e-mail","type":"onetimepin","config":{}}`.
   3. Pergunte ao usuário quais e-mails liberar.
   4. Crie o app de acesso: `POST …/access/apps`
      ```json
      {"name":"Prospect","domain":"prospect.<subdomínio>.workers.dev","type":"self_hosted",
       "session_duration":"720h","allowed_idps":["<id do onetimepin>"],"auto_redirect_to_identity":true,
       "app_launcher_visible":false,
       "policies":[{"name":"E-mails liberados","decision":"allow","include":[{"email":{"email":"<e-mail>"}}]}]}
      ```
      A resposta traz o `aud`. Não mexa em outros apps de acesso da conta.
   5. Passe o time e o app ao Worker: `PATCH …/workers/scripts/prospect/settings`, multipart com o campo `settings` `{"bindings":[…os atuais…, ACCESS_TEAM = "https://<auth_domain>", ACCESS_AUD = "<aud>"]}`.
6. **Conferir sem login**
   - `curl -s -o /dev/null -w "%{http_code} %{redirect_url}" https://prospect.<subdomínio>.workers.dev/api/projects` tem que dar 302 para `<time>.cloudflareaccess.com`.
   - Depois, o usuário entra com o código do e-mail (quem digita é ele) e vê "Nenhum projeto ainda".
7. **Dados**
   - Do artefato ou do computador: no app de lá, Mais › Levar para outro lugar › Copiar backup; no Cloudflare, Colar backup.
   - Varredura nova: seção 7.2 do SKILL.md, com o `d1.sql`.
8. **Atualizar o app depois:** se o código em `app/` mudou, rode antes `npm run skill:app` dentro de `app/`. Depois repita os passos 3 e 4, mandando no `PUT` todos os bindings de novo (o `PUT` troca a lista inteira; leia os atuais em `GET …/workers/scripts/prospect/settings`). O banco e o Access ficam como estão.

Ao falar com o usuário, diga "criado" ou "atualizado", e mostre o link. Nunca escreva na conversa tokens de envio nem segredos.
