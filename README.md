# Prospect: encontre e organize talentos do LinkedIn com o Claude

Você diz ao Claude quem procura ("gerentes de RH em São Paulo, no varejo"). Ele percorre a busca do LinkedIn por você, separa quem combina com o pedido e entrega uma lista curta, a **shortlist**. Depois você faz a triagem num app simples, no celular ou no computador: marca quem vale a pena, anota, acompanha cada pessoa até a conversa.

Tudo é gratuito e de código aberto. Os dados ficam com você: na sua conta do Claude, no seu computador ou na sua conta do Cloudflare, nunca com quem fez o projeto.

<p>
  <img src="docs/prints/02-lista-celular.png" width="250" alt="Lista de perfis no celular">
  <img src="docs/prints/03-perfil-celular.png" width="250" alt="Perfil aberto no celular">
</p>

> Os nomes e empresas das imagens são inventados.

## Sumário

1. [O que vem neste pacote](#1-o-que-vem-neste-pacote)
2. [Do que você precisa](#2-do-que-você-precisa)
3. [Instalar a skill no Claude](#3-instalar-a-skill-no-claude)
4. [Escolher onde o app vai morar](#4-escolher-onde-o-app-vai-morar)
5. [Tutorial: sua primeira pesquisa](#5-tutorial-sua-primeira-pesquisa)
6. [Tutorial: a triagem no app](#6-tutorial-a-triagem-no-app)
7. [Levar os dados de um lugar para outro](#7-levar-os-dados-de-um-lugar-para-outro)
8. [Uso responsável](#8-uso-responsável)
9. [Problemas comuns](#9-problemas-comuns)
10. [Para quem quer mexer no código](#10-para-quem-quer-mexer-no-código)

## 1. O que vem neste pacote

São duas peças que funcionam juntas:

- **A skill** (`linkedin-prospect-mapper`): um conjunto de instruções que ensina o Claude a fazer a pesquisa no LinkedIn do jeito certo. Ele combina o alvo com você antes de começar, só lê as páginas, nunca manda convite nem mensagem e navega em ritmo humano, com pausas.
- **O app Prospect**: onde você faz a triagem do dia a dia. Ele já vem pronto dentro do pacote. Ninguém precisa programar nada, nem pedir ao Claude para criar o app.

> **O que é uma skill?** É como um manual de procedimentos que você entrega ao Claude. Quando você pede algo que o manual cobre, ele segue os passos de lá em vez de improvisar.

## 2. Do que você precisa

- **O app Claude para computador** (Windows ou Mac). A skill usa o navegador que vem dentro dele para abrir o LinkedIn.
- **Uma conta do Claude** em que você consiga instalar skills.
- **Uma conta no LinkedIn.** Quem entra na conta é sempre você: o Claude nunca digita e-mail, senha ou código.

Só para algumas formas de usar o app (veja a seção 4): Node.js no computador, ou uma conta gratuita no Cloudflare.

## 3. Instalar a skill no Claude

1. Na página [**Releases**](../../releases) deste repositório, baixe o arquivo `linkedin-prospect-mapper.skill`.
2. No Claude, abra as **Configurações** e procure a área de **Skills**.
3. Envie o arquivo que você baixou.

Pronto. Para conferir, peça ao Claude: *"Você tem a skill linkedin-prospect-mapper?"*

<details>
<summary>Usa o Claude Code? Instale direto do repositório.</summary>

A raiz deste repositório já é a pasta da skill:

```bash
git clone https://github.com/0x21m/linkedin-prospect-mapper ~/.claude/skills/linkedin-prospect-mapper
```
</details>

## 4. Escolher onde o app vai morar

O mesmo app funciona em três lugares. Cada pessoa configura o seu, e dá para mudar depois sem perder nada (seção 7).

| | **Artefato do Claude** | **Computador** | **Cloudflare** |
| --- | --- | --- | --- |
| Para quem | Quem quer começar já | Quem não quer depender de conta online | Quem quer um link próprio, no celular e no computador |
| Configuração | Nenhuma | Instalar o Node.js | Conta grátis no Cloudflare |
| Onde ficam os dados | Na sua conta do Claude | No navegador daquele computador | No seu banco no Cloudflare, protegido por login |
| Abrir no celular | Pelo app do Claude | Não | Sim, pelo link |
| Custo | O do seu plano do Claude | Zero | Zero no plano grátis |

**Na dúvida, comece pelo artefato.** É o mais fácil.

### 4.1 Artefato do Claude (recomendado para começar)

Um artefato é uma página que o Claude cria e guarda na sua conta. Só você vê.

1. Peça ao Claude: *"Cria o app Prospect para mim."*
2. Na primeira vez, ele cria o app a partir dos arquivos que vêm na skill e liga um banco de dados que só você lê e escreve.
3. Abra o link que ele mostrar. Aparece *"Nenhum projeto ainda"*: está pronto.

Depois, você acha o app na lista de artefatos do Claude, inclusive no app do celular.

> **Quer testar antes de pesquisar?** Baixe [`exemplo/pesquisa-exemplo.json`](exemplo/pesquisa-exemplo.json), uma pesquisa inventada, e use o botão **Importar JSON** do app.

### 4.2 No seu computador

O app abre no seu navegador, e os dados ficam só naquele computador e naquele navegador.

1. Instale o **Node.js**, versão LTS, em [nodejs.org](https://nodejs.org). É um programa gratuito que roda aplicativos web no computador. Clique em avançar até terminar.
2. Baixe este repositório: no topo da página do GitHub, clique no botão verde **Code** › **Download ZIP**, e depois descompacte o arquivo.
3. Abra um terminal **dentro da pasta descompactada**:
   - **Windows:** abra a pasta, clique na barra de endereço, apague o que estiver escrito, digite `cmd` e aperte Enter.
   - **Mac:** abra o app Terminal, digite `cd ` (com espaço), arraste a pasta para a janela e aperte Enter.
4. Digite o comando abaixo e aperte Enter. Na primeira vez, ele pergunta se pode instalar o `serve`: digite `y` e Enter.
   ```
   npx serve assets/app
   ```
5. Quando aparecer `Accepting connections at http://localhost:3000`, abra **http://localhost:3000** no navegador.

Para fechar o app, feche o terminal. Para abrir de novo, repita os passos 3 a 5.

> **Cuidado:** limpar os dados do navegador apaga o app junto. Faça um backup de vez em quando (seção 7).

### 4.3 No Cloudflare (seu link próprio)

O Cloudflare é um serviço que hospeda sites. No plano gratuito, o app ganha um endereço como `https://prospect.seu-nome.workers.dev`. Só entra quem tiver o e-mail liberado por você: a pessoa digita o e-mail e recebe um código. Não existe senha para esquecer.

1. Crie uma conta gratuita em [cloudflare.com](https://dash.cloudflare.com/sign-up).
2. No Claude, adicione o **conector do Cloudflare** e autorize com a conta que você criou.
3. Peça ao Claude: *"Publica o app Prospect no meu Cloudflare."* Ele segue o passo a passo de [`references/cloudflare.md`](references/cloudflare.md):
   - cria o banco de dados;
   - envia o app;
   - liga o endereço;
   - configura o login por e-mail.

   Antes, ele pergunta quais e-mails liberar.
4. Talvez o Claude peça para você abrir uma tela do painel do Cloudflare uma única vez, por exemplo para escolher o nome do seu "time" no Zero Trust, que é gratuito.
5. Abra o link, digite seu e-mail e o código que chegar. A sessão dura 30 dias.

Para liberar mais alguém depois, peça ao Claude: *"Libera o e-mail fulana@exemplo.com no Prospect."*

O plano gratuito do Cloudflare sobra para este uso: 100 mil acessos por dia, 5 GB de banco e até 50 pessoas no login.

## 5. Tutorial: sua primeira pesquisa

1. **Peça a pesquisa.** Por exemplo: *"Mapeia gerentes de RH em Belo Horizonte, setor de saúde."*
2. **Combine o alvo.** O Claude pergunta só o que faltar:
   - variações do cargo (head, coordenador);
   - cidade;
   - setor, e o que fazer com os casos de borda, como consultorias e autônomos;
   - quantas páginas percorrer (começa com 10).

   Ele confirma o alvo numa frase antes de começar.

   **Limites: 50 páginas por dia e 200 por mês.** Cada página aberta no LinkedIn conta uma, seja de busca ou de perfil, e a skill tem uma trava que não passa disso. Um projeto maior é dividido em dias. Os limites existem porque o LinkedIn bloqueia contas que leem muitas páginas em pouco tempo, e a conta gratuita tem uma cota mensal de buscas. A contagem fica guardada no seu computador e não se perde se o LinkedIn derrubar a sessão. Para ver quanto já usou, pergunte ao Claude: *"Quanto do limite do LinkedIn eu já usei?"*
3. **Entre no LinkedIn.** O Claude abre a página de login no navegador do app, e você entra na sua conta. Se aparecer verificação ou captcha, quem resolve é você.
4. **Espere a varredura.** O Claude abre uma página a cada 1 a 2,5 minutos e faz uma pausa maior a cada 5 a 8 páginas, como uma pessoa lendo com calma. Dez páginas levam uns 25 minutos, e as 50 do dia, umas 2 horas. Não use esse navegador enquanto isso. Ao fim de cada busca, ele grava no seu computador o que leu, para nada se perder se o LinkedIn interromper.
5. **Verificação.** Nos perfis com dúvida, como empresa sem setor claro ou consultores, ele abre o perfil e confere o que a empresa faz.
6. **Resultado.** Você recebe:
   - os **aderentes**, que passam em todos os critérios;
   - os **quase aderentes**, com o motivo da dúvida;
   - a marca ★ **Especial** em quem merece atenção primeiro;
   - a lista completa de todos os perfis vistos.
7. **Gravação no app.** Se você já tem o app, o Claude grava a pesquisa nele: no artefato ou no Cloudflare, direto; no computador, ele entrega um arquivo para você usar em **Importar JSON**.

Para continuar a mesma busca nas páginas seguintes, abra no app **Mais › Continuar a varredura**, toque em **Copiar pedido** e cole no Claude. O pedido já diz ao Claude de que página continuar e onde gravar.

## 6. Tutorial: a triagem no app

<p>
  <img src="docs/prints/05-computador.png" width="760" alt="App no computador: menus à esquerda, lista no meio, perfil à direita">
</p>

**Triagem** (o que olhar):

- **Aderentes:** quem passou no filtro. A etiqueta **Checar** marca os quase aderentes.
- **Especiais:** quem tem ★.
- **Não vistos:** quem você ainda não abriu. A bolinha ao lado do nome some quando você abre o perfil.
- **Todos:** todos os perfis da varredura, inclusive os que não passaram no filtro.

**Funil** (em que pé está cada pessoa): **Shortlist → Contatar → Em conversa**, ou **Descartado**.

**No perfil:**

- A **Análise** explica por que a pessoa entrou na lista.
- O botão da etapa (começa em **Novo**) muda a pessoa de lugar no funil.
- **★** marca como Especial.
- **Anotar** guarda observações, por exemplo "falei por telefone, retornar em março".
- O botão ↗ abre o perfil no LinkedIn.
- O menu **⋯** manda o perfil para a lixeira.

**Toda mudança pede confirmação e mostra Desfazer.** Errou? Toque em Desfazer. O que vai para a lixeira pode ser restaurado em **Mais › Abrir a lixeira**.

**Atalhos:**

- **Triagem rápida:** o botão com o número de novos, ao lado da busca, mostra um perfil por vez. Arraste para a direita para mandar à Shortlist, ou para a esquerda para descartar.
- **No computador:** `Ctrl + K` abre a busca, e as teclas numéricas mudam a etapa; o menu de etapas mostra qual tecla é qual.
- **Atividade:** o histórico de tudo que mudou.

## 7. Levar os dados de um lugar para outro

<img src="docs/prints/04-levar-para-outro-lugar.png" width="250" align="right" alt="Tela Levar para outro lugar">

Por exemplo: você começou no artefato e agora quer o link do Cloudflare.

1. No app **antigo**, abra **Mais › Levar para outro lugar** e toque em **Copiar backup**. Fora do artefato, também dá para usar **Baixar backup**.
2. No app **novo**, abra a mesma tela, toque em **Colar backup**, cole e toque em **Importar backup**. Se você baixou o arquivo, use **Importar arquivo**.

Importar **nunca apaga nada**. Entra o que falta, e de cada perfil fica a versão mais recente. Pode importar o mesmo backup duas vezes sem medo.

O backup tem dados pessoais das pessoas pesquisadas. Guarde-o como guardaria uma planilha de candidatos.

<br clear="right">

## 8. Uso responsável

- **Termos do LinkedIn.** O LinkedIn proíbe ferramentas automáticas que coletam dados do site. Para reduzir esse risco, a skill:
  - navega na sua própria sessão, em ritmo humano;
  - só lê as páginas;
  - nunca envia convite nem mensagem.

  Ela também tem uma trava de 50 páginas por dia e 200 por mês, espaça as páginas ao longo do tempo e para sozinha se o LinkedIn pedir verificação. Ainda assim, o uso é por sua conta e risco: ir devagar reduz o risco, mas não deixa o uso permitido pelo LinkedIn, e contas podem ser limitadas. Para volume grande, o caminho oficial são os planos de recrutamento do próprio LinkedIn, como o Recruiter Lite.
- **LGPD.** Perfis do LinkedIn são dados pessoais, mesmo quando públicos:
  - use-os só para a finalidade de recrutamento;
  - não compartilhe listas nem backups;
  - apague os projetos que não usa mais (lixeira › excluir).
- **Gênero.** O LinkedIn não informa gênero, e o Claude deduz pelo primeiro nome, o que pode errar. Filtrar candidatos por gênero só é aceitável em ações afirmativas e programas de diversidade. Fora disso, pode ser discriminação: no Brasil, a Lei 9.029/1995 proíbe.
- **A decisão é sua.** A análise do Claude é um ponto de partida. Confira o perfil antes de contatar alguém.

## 9. Problemas comuns

- **O artefato não abre ou fica em branco.** Recarregue a página. Se aparecer *"O app não abriu"*, mande um print dessa tela ao Claude: ela diz o motivo.
- **"Seu acesso venceu" (Cloudflare).** A sessão de 30 dias acabou. Recarregue a página e entre de novo com o código do e-mail.
- **O LinkedIn pediu verificação no meio da varredura.** A varredura para na hora, o que já foi lido fica gravado no seu computador, e o dia fica encerrado. Resolva a verificação no navegador do app e continue no dia seguinte.
- **"Limite de 50 páginas por dia" ou "de 200 páginas no mês".** A trava funcionou. O Claude entrega o que já leu, e você continua amanhã, ou no dia 1º.
- **No computador, `npx` não é reconhecido.** O Node.js não foi instalado, ou o terminal estava aberto antes da instalação. Feche o terminal e abra de novo.
- **Os dados sumiram no computador.** O navegador foi limpo. Importe o seu último backup.

## 10. Para quem quer mexer no código

```
SKILL.md        instruções da skill (o que o Claude lê)
scripts/        trava e ritmo (limite.mjs), leitura das páginas (extract_page.js), junção das buscas (juntar.mjs),
                gravação no app (app_ops.mjs), envio ao Cloudflare (cf_assets.mjs)
references/     publicar no Cloudflare passo a passo
assets/         modelo da shortlist e o app pronto: app/ (artefato e computador), cloud/ (Cloudflare)
exemplo/        pesquisa inventada para testar
app/            código do app (React, Vite, Tailwind) e do servidor do Cloudflare (worker/)
docs/           imagens deste guia (ficam fora do .skill)
```

Dentro de `app/`:

| Comando | O que faz |
| --- | --- |
| `npm install` | instala as dependências |
| `npm run dev` | abre o app para desenvolver (banco PGlite no navegador) |
| `npm test` | testes de lógica |
| `npm run test:e2e` | testes de fluxo no navegador |
| `npm run dev:cloud` | a versão Cloudflare com banco local, sem login |
| `npm run skill:app` | gera o app pronto em `assets/` a partir do código |
| `npm run skill:pack` | gera o `linkedin-prospect-mapper.skill` a partir do último commit |

Notas:

- Os testes de fluxo usam uma pesquisa em `app/dev-data/gm-curitiba.json`, pasta que fica fora do git. Uma cópia de `exemplo/pesquisa-exemplo.json` com esse nome serve de ponto de partida.
- `app/wrangler.jsonc` vem sem conta, banco nem login. Para publicar com `npm run deploy`, preencha os seus dados; o caminho pelo Claude (seção 4.3) não usa esse arquivo.
- As regras do projeto, para pessoas e para o Claude, estão em [`app/CLAUDE.md`](app/CLAUDE.md).
- **Dados reais de pesquisas nunca vão para o repositório.** A pasta `app/dev-data/` está fora do git, e o `.skill` é gerado só com o que está no git.

### Como este projeto foi feito

Este projeto foi feito conversando com o Claude, como exemplo de ferramenta de trabalho construída com IA por quem não é programador:

1. Primeiro veio a pesquisa no LinkedIn, feita à mão com o Claude.
2. Depois, a skill, para repetir a pesquisa sempre do mesmo jeito.
3. Em seguida, o app de triagem, como artefato.
4. Por fim, o link próprio no Cloudflare.

O `app/CLAUDE.md` guarda as regras que foram combinadas pelo caminho. É um bom lugar para ver como orientar o Claude num projeto.

## Licença

[MIT](LICENSE): use, adapte e compartilhe à vontade, mantendo o aviso de licença.
