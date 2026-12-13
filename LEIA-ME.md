# PASCOM — App de escalas
### Pastoral da Comunicação · Paróquia Nossa Senhora do Rosário

App instalável no celular (PWA), feito em HTML/CSS/JS puro + Supabase, hospedado no GitHub Pages.

- **Equipe:** cria a conta, espera a aprovação, vê a escala, o horário de chegada e quem posta, troca de dia, avisa que enviou o material, pede artes.
- **Coordenação:** aprova quem entra, gera e publica a escala do mês, acompanha o envio do material, as faltas e os aniversários, e edita as dicas e as configurações.

---

## ✅ O seu app já está no ar
O banco já está pronto: os ajustes de cada etapa já foram rodados. A partir de agora:

1. **Para atualizar o app:** envie os arquivos novos para o GitHub, substituindo os antigos.
2. **Sempre que mudar algum arquivo:** aumente a `VERSAO` no começo do `sw.js` (ex.: `pascom-v10` → `pascom-v11`). Assim os celulares baixam a versão nova.
3. **Para adicionar ou tirar um coordenador:** use `banco/COORDENADORES_adicionar_ou_remover.sql` (instruções dentro dele).

A pasta `banco/ajustes_ja_rodados/` guarda os ajustes das etapas 3, 4 e 7, só como registro. **Não precisa rodar de novo.**

---

## 🛠️ Instalar do zero (outro projeto ou outra paróquia)

### 1. Supabase
1. Em [supabase.com](https://supabase.com), crie um projeto novo e anote a senha do banco.
2. **Authentication → Sign In / Providers → Email**: deixe **Email** ligado e **Confirm email desligado**.
3. **SQL Editor → New query**: cole todo o `banco/pascom_banco.sql` e clique em **Run**. Esse arquivo já tem tudo, inclusive os ajustes das etapas. Os da pasta `ajustes_ja_rodados` **não** são necessários.
4. **Project Settings → API** (ou **Data API**): copie a **URL** e a **Publishable key**.

> ⚠️ Nunca coloque a chave **service_role / secret** em nenhum arquivo do app. Só a *publishable* vai no código.

### 2. Configurar o app
Abra `js/config.js` e troque:
```js
SUPABASE_URL: "https://SEU-PROJETO.supabase.co",
SUPABASE_KEY: "sb_publishable_...",
DOMINIO_LOGIN: "pascom.app",   // não precisa mudar
DDD_PADRAO: "87"               // DDD usado quando a pessoa digita sem DDD
```

### 3. Publicar no GitHub Pages
1. Crie um repositório (ex.: `pascom`) e envie o **conteúdo** desta pasta.
2. **Settings → Pages**: Source **Deploy from a branch**, branch `main`, pasta `/ (root)`.
3. Em 1 ou 2 minutos o app fica em `https://SEU-USUARIO.github.io/pascom/`.
4. A área da coordenação fica em `https://SEU-USUARIO.github.io/pascom/coordenador/` (ou pelo link **Sou coordenador** na tela de entrada).

### 4. Primeiro coordenador
1. **Authentication → Users → Add user → Create new user**: e-mail, senha provisória e **Auto Confirm User** marcado.
2. Rode o `banco/COORDENADORES_adicionar_ou_remover.sql` com o nome e o e-mail da pessoa.
3. Entre pelo **Sou coordenador** e troque a senha em **Configurações**.

### 5. Primeiros passos no painel
Dentro do painel, o menu **📘 Como usar** explica cada parte. A ordem é:
1. **Configurações**: links (grupos, pasta), contatos, regras, logos e a tela "O que é ser PASCOM".
2. **Igrejas**: horários das missas, vagas, postagem e horário de chegada.
3. Mande o link do app para a equipe. Cada pessoa cria a conta e aparece em **Pedidos de entrada**.
4. Aceite as pessoas e marque o selo **📲 Insta** em quem posta.
5. **Escala**: gere, ajuste, publique e mande a imagem no grupo.

---

## 📱 Instalar no celular (para a equipe)
- **Android (Chrome):** ⋮ → **Adicionar à tela inicial** (ou **Instalar app**).
- **iPhone (Safari):** botão de compartilhar → **Adicionar à Tela de Início**.

Dentro do app, em **Perfil → Como usar o app**, tem o guia completo para a equipe.

---

## 🔒 Segurança (como está protegido)
- Toda regra de acesso está **no banco** (RLS), não só nas telas.
- Quem ainda não foi aprovado não vê escala, equipe, igrejas nem dicas.
- Cada membro só altera os próprios dados. Nome, telefone, selo Insta e aprovação, só a coordenação muda.
- O telefone completo só aparece para quem posta e para quem faz artes (para receber material e pedidos). Para o resto, aparecem só os 4 últimos números.
- Excluir um membro apaga também a conta de login.
- Escalas antigas são apagadas sozinhas (fica o mês atual e o anterior), e o histórico de quem serviu fica guardado para a assiduidade.

---

## 📁 Pastas
| Arquivo | O que é |
|---|---|
| `index.html` | App da equipe |
| `coordenador/` | Área da coordenação: `coord.js` (painel, membros, igrejas, dicas, configurações), `escala.js` (escala, eventos e festas), `acompanhar.js` (assiduidade e aniversários), `pedidos.js` (pedidos de entrada), `guia.js` (Como usar), `coord.css` |
| `css/app.css` | Todo o visual. **As cores (Preto PASCOM e Vermelho Rosário) ficam no começo do arquivo** |
| `js/config.js` | Endereço e chave do Supabase |
| `js/ui.js` | Avisos, janelas, máscaras, recorte de foto, datas, tela de espera, guias |
| `js/api.js` | Conversa com o banco |
| `js/app.js` | Telas da equipe |
| `js/gerador.js` | Gerador de escala (quem serve e quem posta) |
| `js/pdf.js` | Imagem, PDF e texto da escala e o cartão de aniversário |
| `icons/` | Brasão, `logo-pascom.png` (logo padrão), `logo-nome.svg` e os ícones do app |
| `vendor/` | Bibliotecas guardadas no próprio app (Supabase, html2canvas, jsPDF) |
| `sw.js` · `manifest.json` | Funcionamento como app instalado |
| `banco/` | `pascom_banco.sql` (banco completo), `COORDENADORES_adicionar_ou_remover.sql` e os ajustes já rodados |

---

## Etapas do desenvolvimento
- [x] 1 · Banco
- [x] 2 · Visual e PWA
- [x] 3 · Cadastro completo e perfil
- [x] 4 · Área do coordenador
- [x] 5 · Gerador de escala
- [x] 6 · Escala para a equipe (material, imagem, PDF e texto)
- [x] 7 · Trocas, Pedir uma arte, aniversários e assiduidade
- [x] 7.1 · Aprovação de entrada (tela "O que é ser PASCOM", aceitar, excluir, bloquear)
- [x] 8 · Revisão final: guias "Como usar" (equipe e coordenação), cartão de aniversário com a paróquia no centro, revisão em 360px e este LEIA-ME
