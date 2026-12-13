/* =====================================================================
   PASCOM · Coordenação — COMO USAR (guia da coordenação)
   ===================================================================== */

const GUIA_COORD = [
  { ico: "🚀", titulo: "Primeiros passos", texto: "Faça nesta ordem na primeira vez:\n- *Configurações*: links dos grupos e da pasta, contatos, regras (limite por mês, horário de chegada) e logos\n- *Igrejas*: cadastre cada igreja com os horários das missas, quantas pessoas servem e se tem postagem\n- *Membros*: marque o selo *📲 Insta* em quem tem acesso ao Instagram da paróquia\n- *Dicas*: revise as orientações que a equipe vê no app\n- Mande o link do app no grupo para a equipe criar a conta" },
  { ico: "🆕", titulo: "Pedidos de entrada", texto: "Quem cria a conta fica vendo só a tela *O que é ser PASCOM* até você aceitar.\n- *✓ Aceitar*: a pessoa passa a usar o app\n- *Excluir*: a conta é apagada (com o mesmo número dá para criar outra, que volta para cá)\n- *🔒 Bloquear*: a pessoa não entra mais nem cria outra conta com esse número. Dá para desbloquear depois\n\nO texto da tela de espera muda em *Configurações*. Quem você cadastra pelo painel já entra aprovado." },
  { ico: "🗓️", titulo: "Montar a escala do mês", texto: "Em *Escala*, escolha o mês e toque em *✨ Gerar escala*. O app distribui as pessoas seguindo a disponibilidade de cada um e os limites do mês, e escolhe quem posta.\n- *🔓/🔒*: trava a pessoa naquele dia. Ao gerar de novo, os travados ficam\n- Toque no nome para *trocar a pessoa*\n- *+ Escolher quem serve / quem posta*: completa uma vaga\n- *⚙️ Ajustar este dia*: muda vagas, postagem, pasta e horário de chegada só daquele dia\n- *🔄 Gerar de novo*: refaz o que não está travado\n\nEnquanto for rascunho, a equipe não vê. Quando estiver pronta, toque em *✅ Publicar*." },
  { ico: "📲", titulo: "Quem posta", texto: "Cada missa com postagem tem uma pessoa que posta. Se alguém servindo tem o selo 📲, ela mesma posta. Se não, o app escolhe alguém com o selo, em rodízio.\n\nSó quem tem o selo pode assumir a postagem em uma troca." },
  { ico: "📄", titulo: "Mandar a escala no grupo", texto: "Na escala, toque em *📄 Imagem, PDF ou texto*:\n- *Imagem*: para mandar no WhatsApp\n- *PDF*: para imprimir\n- *Texto*: para colar direto no grupo" },
  { ico: "🔁", titulo: "Trocas e quem não pode ir", texto: "A equipe troca pelo próprio app: quem não pode ir avisa no grupo e pede a troca para alguém, que aceita no app.\n\nNo *Painel* aparece quem marcou que não pode ir e ainda não conseguiu troca. Toque em 💬 para falar com a pessoa ou em 🔁 para abrir a escala e trocar você mesmo." },
  { ico: "📈", titulo: "Material e faltas", texto: "Depois da missa, quem serviu manda o material para quem posta e toca em *Enviei o material*.\n- Em *Assiduidade* você vê quantas vezes cada um serviu e postou, quem ainda não enviou e as faltas\n- Na ficha da pessoa dá para marcar ou desmarcar o envio\n- Falta só existe em imprevisto de última hora: marque pelo *✕* no cartão da missa que já passou" },
  { ico: "⛪", titulo: "Eventos e festas", texto: "Em *Eventos e festas* você cadastra missas fora do horário normal (casamento, celebração especial) e as *festas* da paróquia, com os dias e os ajustes de horário. Tudo entra na escala do mês quando você gerar." },
  { ico: "👥", titulo: "Membros", texto: "Toque em um membro para abrir a ficha:\n- Selo *📲 Insta*, o que gosta de fazer e aniversário\n- *Redefinir senha* quando a pessoa esquecer\n- Deixar inativo (não entra nas escalas) ou excluir\n\n*➕ Cadastrar membro* serve para quem precisa de ajuda: depois a pessoa cria a conta com o mesmo telefone e já entra." },
  { ico: "🎂", titulo: "Aniversários", texto: "Em *Aniversariantes* aparecem os do mês. Toque para gerar a imagem de parabéns: no celular, a imagem e a mensagem vão juntas para o WhatsApp. No computador, a mensagem fica copiada para colar.\n\nA mensagem padrão muda em *Configurações*." },
  { ico: "⚙️", titulo: "Configurações", texto: "Links, contatos, regras, opções de *O que gosto de fazer*, logos, mensagens (arte, aniversário) e a tela de espera.\n\nO botão *💾 Salvar* fica sempre no rodapé. Quando aparece *● Alterações não salvas*, é só tocar nele." },
  { ico: "🔐", titulo: "Coordenadores", texto: "Cada coordenador entra com o próprio e-mail e senha. Para adicionar ou tirar um coordenador, use o arquivo *COORDENADORES_adicionar_ou_remover.sql* (está na pasta *banco*) no Supabase, seguindo as instruções dentro dele.\n\nTudo o que a coordenação faz fica registrado em *Histórico*." }
];

function secGuia(el) {
  el.innerHTML = `<div class="entra-lista guia-coord">
    <div class="guia-topo"><div class="ico">📘</div><h3>Como usar o painel</h3><p>Toque em um assunto para abrir.</p></div>
    ${UI.guiaHTML(GUIA_COORD)}
  </div>`;
}
