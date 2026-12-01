// ===================== Tutorial de boas-vindas (abre sozinho na 1ª vez) =====================
// Pedido do Thiago em 01/12/2026: em vez de mandar uma apresentação à parte, o próprio app
// ensina o que dá para fazer e, no fim, pede a permissão do Google Drive.
const TUTORIAL_CHAVE = 'caderno-tutorial-visto';
const ehIphone = /iPhone|iPad|iPod/i.test(navigator.userAgent);
const instalado = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;

function passosTutorial() {
  const p = [
    { ico: '🛵', tit: 'Bem-vindo ao Caderno de Entregas',
      txt: 'Seu caderno de entregas no celular. Em poucos toques: <b>anote</b> cada entrega, <b>monte a rota</b> no Maps e <b>mande o relatório</b> do acerto pronto no WhatsApp.' },
    { ico: '🎤', tit: 'Anote falando',
      txt: 'Na aba <b>Lançar</b>, toque no campo e no <b>microfone do teclado</b>. Fale o endereço, o valor e a loja, em qualquer ordem.<span class="tut-ex">"Rua 20, número 300, Centro, 7 reais, Visual Calçados"</span>Toque em <b>Conferir</b> e depois em <b>Salvar</b>.' },
    { ico: '💰', tit: 'Entrega mais longe?',
      txt: 'Sem falar o valor, vale o <b>valor padrão da loja</b>. Se a entrega for mais longe, é só falar: <b>"10 reais"</b>. Dá para corrigir na hora de conferir.' },
    { ico: '🗺️', tit: 'Monte a rota',
      txt: 'Na aba <b>Rotas</b>, marque as entregas do dia, <b>segure e arraste</b> para pôr na ordem e toque em <b>Abrir no Maps</b>. O botão <b>Mapa</b> de cada entrega acha o endereço na hora.' },
    { ico: '📲', tit: 'No acerto, relatório pronto',
      txt: 'Na aba <b>Relatório</b>, escolha a loja: a quinzena já vem marcada. Toque em <b>Mandar no WhatsApp</b> e escolha o grupo da loja. Recebeu? <b>Marcar como acertado</b>.' },
  ];
  if (!instalado()) p.push(ehIphone
    ? { ico: '📌', tit: 'Deixe na tela do iPhone',
        txt: 'Para abrir como aplicativo: no <b>Safari</b>, toque em <b>Compartilhar</b> (o quadrado com a seta para cima) e em <b>Adicionar à Tela de Início</b>. Depois abra sempre pelo ícone <b>Entregas</b>.' }
    : { ico: '📌', tit: 'Deixe na tela do celular',
        txt: 'Para abrir como aplicativo: no <b>Chrome</b>, toque nos três pontinhos <b>⋮</b> e em <b>Adicionar à tela inicial</b>. Depois abra sempre pelo ícone <b>Entregas</b>.' });
  p.push({ ico: '☁️', tit: 'Guarde tudo no seu Google Drive', final: true,
    txt: 'Para não perder nada se trocar de celular, o caderno salva uma cópia no <b>seu</b> Google Drive a cada entrega. Ele só mexe no arquivo dele, mais nada.<span class="tut-aviso">Na tela do Google: escolha sua conta e <b>marque a caixa do Google Drive</b> antes de tocar em Continuar.</span>' });
  return p;
}

let tutI = 0, tutPassos = [];
function abrirTutorial() {
  tutPassos = passosTutorial(); tutI = 0;
  $('tutorial').hidden = false; document.body.style.overflow = 'hidden';
  desenharTutorial();
  setTimeout(() => $('tutProx').focus(), 50);
}
function fecharTutorial() {
  try { localStorage.setItem(TUTORIAL_CHAVE, '1'); } catch (e) {}
  $('tutorial').hidden = true; document.body.style.overflow = '';
}
function desenharTutorial() {
  const p = tutPassos[tutI], ultimo = tutI === tutPassos.length - 1;
  $('tutIco').textContent = p.ico;
  $('tutTit').textContent = p.tit;
  $('tutTxt').innerHTML = p.txt;
  $('tutPontos').innerHTML = tutPassos.map((_, i) => `<span class="${i === tutI ? 'on' : ''}"></span>`).join('');
  $('tutPontos').setAttribute('aria-label', `Passo ${tutI + 1} de ${tutPassos.length}`);
  $('tutVoltar').style.visibility = tutI ? 'visible' : 'hidden';
  $('tutPular').hidden = ultimo;
  const conectado = typeof dv !== 'undefined' && dv.conectado && dv.erro !== 'sem_permissao';
  $('tutProx').textContent = !ultimo ? 'Próximo' : conectado ? 'Começar' : 'Conectar ao Google Drive';
  $('tutDepois').hidden = !ultimo || conectado;
  const c = $('tutCartao'); c.classList.remove('entra'); void c.offsetWidth; c.classList.add('entra');
}
function tutAvancar() {
  if (tutI < tutPassos.length - 1) { tutI++; desenharTutorial(); return; }
  const conectado = dv.conectado && dv.erro !== 'sem_permissao';
  fecharTutorial();
  if (!conectado) conectarDrive(false);
}
function tutRecuar() { if (tutI > 0) { tutI--; desenharTutorial(); } }

function iniciarTutorial() {
  $('tutProx').addEventListener('click', tutAvancar);
  $('tutVoltar').addEventListener('click', tutRecuar);
  $('tutPular').addEventListener('click', () => { tutI = tutPassos.length - 1; desenharTutorial(); });
  $('tutDepois').addEventListener('click', () => { fecharTutorial(); toast('Quando quiser, conecte o Drive na aba Lojas.', 4000); });
  $('verTutorial').addEventListener('click', abrirTutorial);
  // arrastar o dedo para os lados troca de passo
  let x0 = null;
  $('tutCartao').addEventListener('pointerdown', e => { x0 = e.clientX; });
  $('tutCartao').addEventListener('pointerup', e => {
    if (x0 === null) return; const dx = e.clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) (dx < 0 ? tutAvancar : tutRecuar)();
  });
  addEventListener('keydown', e => {
    if ($('tutorial').hidden) return;
    if (e.key === 'ArrowRight') tutAvancar(); else if (e.key === 'ArrowLeft') tutRecuar();
  });
  let visto = false; try { visto = localStorage.getItem(TUTORIAL_CHAVE) === '1'; } catch (e) { visto = true; }
  // quem já usa o caderno (tem entregas ou já conectou o Drive) não vê o tutorial sozinho
  if (!visto && !st.entregas.length && !dv.conectado) abrirTutorial();
}
