# PASCOM — App de escalas (Paróquia Nossa Senhora do Rosário)

App instalável (PWA) feito com HTML/CSS/JS puro + Supabase, hospedado no GitHub Pages.

## Etapas
- [x] **1 · Banco** — `banco/pascom_banco.sql` (já rodado)
- [x] **2 · Visual e PWA** — entrar, criar conta, bem-vindo, abas, Dicas
- [x] **3 · Cadastro completo e perfil** — o que gosto de fazer, foto, aniversário, dicas depois do cadastro, meus dados, disponibilidade, ficar inativo (rode `banco/etapa3_ajuste.sql`)
- [x] **4 · Área do coordenador** — login por e-mail, painel, membros (selo 📲 Insta, o que gosta de fazer, senha), igrejas (vagas, postagem, chegada, exceções), editor das Dicas, configurações (links, contatos, regras, logos, símbolo e brasão da paróquia) e histórico (rode `banco/etapa4_ajuste.sql`)
- [x] **5 · Gerador de escala** — quem serve (rodízio) + quem posta (regra do selo 📲), rascunho, ajustar dia (vagas, postagem, pasta, chegada), travar, trocar, publicar; eventos e festividades. Logos quadradas.
- [x] **6 · Escala para a equipe** — próximo serviço, abas Próximas/Meus dias/Passaram, horário de chegada, quem posta com WhatsApp, pasta e "Enviei o material"; imagem, PDF e texto (equipe e coordenação)
- [x] **7 · Trocas e acompanhamento** — "Não posso ir" + aviso no grupo, pedir troca (postagem só com quem tem 📲), aceitar/recusar; sem "Você foi?" (falta só por imprevisto, marcada pela coordenação); "Pedir uma arte"; aniversários com imagem de parabéns; Assiduidade (serviu, postou, enviou o material, faltas); painel com quem ainda está sem troca; mensagens editáveis. Sem SQL novo.
- [x] **7.1 · Aprovação de entrada** — quem cria a conta fica na tela "O que é ser PASCOM" até a coordenação aceitar; aba Pedidos de entrada (aceitar, excluir, bloquear); texto da tela editável; parabéns com foto e mensagem juntas; Configurações com o botão Salvar acompanhando a rolagem (rode `banco/etapa7_aprovacao.sql`)
- [ ] 8 · Revisão final e guias

## Publicar no GitHub Pages
1. Crie um repositório (ex.: `pascom`) e envie o **conteúdo** desta pasta.
2. **Settings → Pages**: Source **Deploy from a branch**, branch `main`, pasta `/ (root)`.
3. Em 1 ou 2 minutos o app fica em `https://SEU-USUARIO.github.io/pascom/`.

## Sempre que mudar algum arquivo
Aumente a `VERSAO` no `sw.js` (ex.: `pascom-v2`). Assim os celulares baixam a versão nova.

## Pastas
- `index.html` — app do membro · `coordenador/` — área do coordenador (`coord.js` e `coord.css`)
- `css/app.css` — todo o visual. **As cores (Preto PASCOM e Vermelho Rosário) ficam no começo do arquivo.**
- `js/config.js` — endereço e chave do Supabase
- `js/ui.js` — avisos, janelas, máscaras, recorte de foto, datas
- `js/api.js` — conversa com o banco · `js/app.js` — telas do membro
- `js/pdf.js` — imagem, PDF e texto da escala · `js/gerador.js` — o gerador de escala (quem serve e quem posta) · `coordenador/escala.js` — escala, eventos e festas
- `icons/` — brasão, `logo-pascom.png` (logo sem o brasão, fundo escuro), `logo-nome.svg` (fundo claro) e ícones do app
- `vendor/` — biblioteca do Supabase guardada no próprio app
- `banco/` — scripts SQL
