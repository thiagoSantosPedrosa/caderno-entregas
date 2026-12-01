// ===================== Google Drive: cópia automática no Drive do motoboy =====================
// Login pelo Google com redirecionamento (funciona no iPhone com o caderno instalado na tela de início).
// Escopo drive.file: o caderno só enxerga o arquivo que ele mesmo criou no Drive.
const DRIVE = {
  CLIENT_ID: '240408362904-j19n1an15pikcn8slfi9m2lbcmnog6kn.apps.googleusercontent.com', // ← colar aqui o "ID do cliente" do Google Cloud (termina em .apps.googleusercontent.com)
  ESCOPO: 'https://www.googleapis.com/auth/drive.file openid email',
  ARQUIVO: 'Caderno de Entregas - backup.json',
  CHAVE: 'caderno-entregas-drive',
};
let dv = {};
try { dv = JSON.parse(localStorage.getItem(DRIVE.CHAVE)) || {}; } catch (e) { dv = {}; }
// dv = { conectado, email, token, expira, arquivoId, ultimo, pendente, erro }
let enviando = false, timerDrive = null, protegido = false;
const tokenOk = () => !!dv.token && Date.now() < (dv.expira || 0);
const enderecoApp = () => location.origin + location.pathname;
function salvarDv() { try { localStorage.setItem(DRIVE.CHAVE, JSON.stringify(dv)); } catch (e) {} renderDrive(); }
const horaCurta = ms => { const d = new Date(ms), h = new Date(); return (ymd(d) === ymd(h) ? 'hoje' : dBR(ymd(d)).slice(0, 5)) + ` às ${p2(d.getHours())}:${p2(d.getMinutes())}`; };

function conectarDrive(silencioso) {
  if (!DRIVE.CLIENT_ID) { toast('O acesso ao Drive ainda não foi configurado. Avise a loja.'); return; }
  if (!navigator.onLine) { toast('Sem internet agora. Tente de novo quando tiver sinal.'); return; }
  const estado = Math.random().toString(36).slice(2) + Date.now().toString(36);
  try { localStorage.setItem('caderno-oauth-estado', estado); } catch (e) {}
  const p = new URLSearchParams({ client_id: DRIVE.CLIENT_ID, redirect_uri: enderecoApp(), response_type: 'token',
    scope: DRIVE.ESCOPO, include_granted_scopes: 'true', state: estado });
  if (silencioso) p.set('prompt', 'none');
  else if (dv.erro === 'sem_permissao') p.set('prompt', 'consent');
  if (dv.email) p.set('login_hint', dv.email);
  location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + p;
}

// volta do Google: o token chega no endereço, depois do #
function lerRetornoGoogle() {
  if (!/[#&](access_token|error)=/.test(location.hash)) return;
  const h = new URLSearchParams(location.hash.slice(1));
  history.replaceState(null, '', enderecoApp());
  let esperado = null;
  try { esperado = localStorage.getItem('caderno-oauth-estado'); localStorage.removeItem('caderno-oauth-estado'); } catch (e) {}
  if (!esperado || h.get('state') !== esperado) return;
  if (h.get('access_token')) {
    const novo = !dv.conectado;
    Object.assign(dv, { token: h.get('access_token'), expira: Date.now() + ((parseInt(h.get('expires_in'), 10) || 3600) - 120) * 1000,
      conectado: true, erro: null, detalhe: null, pendente: true });
    // o Google mostra uma caixa por permissao; se a do Drive ficou desmarcada, o token nao grava nada (visto em 01/12/2026)
    const escopos = h.get('scope') || '';
    if (escopos && !escopos.includes('drive.file')) {
      Object.assign(dv, { token: null, expira: 0, erro: 'sem_permissao' });
      salvarDv();
      toast('Faltou marcar a caixa do Google Drive. Toque em "Salvar no Drive agora" e marque a caixa.', 6000);
      return;
    }
    salvarDv();
    if (novo) toast('Google Drive conectado');
  } else {
    dv.erro = h.get('error') || 'erro';
    salvarDv();
    if (!['interaction_required', 'login_required', 'consent_required'].includes(dv.erro) && dv.erro !== 'access_denied') toast('Não conectou ao Drive (' + dv.erro + ').');
    if (dv.erro === 'access_denied') toast('Conexão com o Drive cancelada.');
  }
}

async function apiDrive(url, opt = {}) {
  const r = await fetch(url, { ...opt, headers: { ...(opt.headers || {}), Authorization: 'Bearer ' + dv.token } });
  if (r.status === 401) { dv.token = null; dv.expira = 0; throw new Error('401'); }
  if (!r.ok) throw new Error(r.status + ' ' + (await r.text()).slice(0, 160));
  return r;
}
// junta uma cópia (do Drive ou do texto) com o que está no celular, sem duplicar
function juntar(dados) {
  const ids = new Set(st.entregas.map(e => e.id)); let novas = 0;
  (dados.entregas || []).forEach(e => { if (e && e.id && !ids.has(e.id)) { st.entregas.push(e); ids.add(e.id); novas++; } });
  (dados.lojas || []).forEach(l => { if (l && l.nome && !lojaPorNome(l.nome)) st.lojas.push(l); });
  if (dados.cidade && !st.cidade) st.cidade = dados.cidade;
  return novas;
}
async function procurarArquivo() {
  const q = encodeURIComponent(`name='${DRIVE.ARQUIVO}' and trashed=false`);
  const r = await (await apiDrive(`https://www.googleapis.com/drive/v3/files?q=${q}&spaces=drive&orderBy=modifiedTime%20desc&fields=files(id,modifiedTime)`)).json();
  return r.files && r.files.length ? r.files[0].id : null;
}
async function baixarArquivo(id) {
  const j = await (await apiDrive(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`)).json();
  return j && j.dados ? j.dados : j;
}
async function buscarEmail() {
  try { const u = await (await apiDrive('https://www.googleapis.com/oauth2/v3/userinfo')).json(); if (u.email) dv.email = u.email; } catch (e) {}
}

async function enviarDrive() {
  if (enviando || !dv.conectado || !dv.pendente) return;
  if (!navigator.onLine || !tokenOk()) { renderDrive(); return; }
  enviando = true; renderDrive();
  try {
    if (!dv.email) await buscarEmail();
    if (!dv.arquivoId) {
      // 1ª vez neste celular: se já existe cópia no Drive (celular novo ou dados apagados), recupera ANTES de gravar por cima
      const id = await procurarArquivo();
      if (id) {
        const n = juntar(await baixarArquivo(id));
        dv.arquivoId = id; salvarLocal(); renderTudo();
        if (n) toast(`${n} entrega(s) recuperada(s) do Drive`, 4000);
      }
    }
    const corpo = JSON.stringify({ app: 'caderno-entregas', versao: 1, salvoEm: new Date().toISOString(), dados: st });
    let ok = false;
    if (dv.arquivoId) {
      try {
        await apiDrive(`https://www.googleapis.com/upload/drive/v3/files/${dv.arquivoId}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: corpo });
        ok = true;
      } catch (e) { if (/^40[34]/.test(e.message)) dv.arquivoId = null; else throw e; }
    }
    if (!ok) {
      const b = 'caderno' + Date.now().toString(36);
      const meta = { name: DRIVE.ARQUIVO, mimeType: 'application/json', description: 'Cópia automática do Caderno de Entregas. Não apague.' };
      const multipart = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${corpo}\r\n--${b}--`;
      const r = await (await apiDrive('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
        { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body: multipart })).json();
      dv.arquivoId = r.id;
    }
    Object.assign(dv, { pendente: false, ultimo: Date.now(), erro: null, detalhe: null });
  } catch (e) {
    dv.erro = e.message === '401' ? 'expirou' : (navigator.onLine ? 'falhou' : 'offline');
    dv.detalhe = String(e && e.message || e).slice(0, 200);  // motivo do erro, mostrado na aba Lojas
    if (/insufficient/i.test(dv.detalhe)) Object.assign(dv, { erro: 'sem_permissao', token: null, expira: 0 });
  }
  enviando = false; salvarDv();
}
function agendarDrive() {
  if (!dv.conectado) { renderDrive(); return; }
  dv.pendente = true; salvarDv();
  clearTimeout(timerDrive); timerDrive = setTimeout(enviarDrive, 2000);
}
async function recuperarDrive() {
  if (!tokenOk()) { conectarDrive(false); return; }
  try {
    const id = dv.arquivoId || await procurarArquivo();
    if (!id) { toast('Ainda não há cópia no Drive.'); return; }
    const n = juntar(await baixarArquivo(id)); dv.arquivoId = id;
    salvarLocal(); salvarDv(); renderTudo(); toast(n ? `${n} entrega(s) recuperada(s) do Drive` : 'Tudo do Drive já está neste celular');
  } catch (e) { toast('Não deu para ler o Drive agora. Tente de novo.'); }
}

function renderDrive() {
  if (!$('nuvem')) return;
  let cls = '', txt = '', titulo = '', detalhe = '';
  if (!dv.conectado) { cls = 'mal'; txt = 'Drive não conectado'; titulo = 'Não conectado'; detalhe = 'As entregas estão só neste celular.'; }
  else if (dv.erro === 'sem_permissao') { cls = 'mal'; txt = 'Drive: falta permissão'; titulo = 'Falta a permissão do Drive'; detalhe = 'Toque em "Salvar no Drive agora". Na tela do Google, MARQUE a caixa "Ver, editar, criar e excluir apenas os arquivos do Google Drive que você usa com este app" e toque em Continuar.'; }
  else if (enviando) { cls = 'espera'; txt = 'Salvando no Drive…'; titulo = 'Salvando…'; }
  else if (dv.pendente && !tokenOk()) { cls = 'espera'; txt = 'Drive: toque para salvar'; titulo = 'Falta salvar no Drive'; detalhe = 'O acesso ao Drive vence de hora em hora. Toque em "Salvar no Drive agora" (abre o Google e volta sozinho).'; }
  else if (dv.pendente && !navigator.onLine) { cls = 'espera'; txt = 'Drive: espera internet'; titulo = 'Esperando internet'; detalhe = 'Salva no Drive sozinho quando o sinal voltar.'; }
  else if (dv.pendente && dv.erro === 'falhou') { cls = 'mal'; txt = 'Drive: não salvou'; titulo = 'Não conseguiu salvar'; detalhe = 'Toque em "Salvar no Drive agora" para tentar de novo.' + (dv.detalhe ? ' Motivo: ' + dv.detalhe : ''); }
  else if (dv.ultimo) { cls = 'ok'; txt = 'Drive: salvo ' + horaCurta(dv.ultimo); titulo = 'Tudo salvo no Drive'; detalhe = 'Última cópia ' + horaCurta(dv.ultimo) + '.'; }
  else { cls = 'espera'; txt = 'Drive conectado'; titulo = 'Conectado'; detalhe = 'A primeira cópia vai na próxima entrega salva.'; }
  $('nuvem').className = 'nuvem ' + cls; $('nuvemTxt').textContent = txt;
  $('driveStatus').innerHTML = `<b>${esc(titulo)}</b>${dv.conectado && dv.email ? `<span class="sub">Conta: ${esc(dv.email)}</span>` : ''}${detalhe ? `<span class="sub">${esc(detalhe)}</span>` : ''}` +
    (dv.conectado ? `<span class="sub">Arquivo no Drive: ${esc(DRIVE.ARQUIVO)}</span>` : '');
  $('drConectar').hidden = !!dv.conectado;
  $('drEnviar').hidden = !dv.conectado; $('drEnviar').disabled = enviando;
  $('drRecuperar').hidden = !dv.conectado; $('drDesligar').hidden = !dv.conectado;
  // aviso na aba Lançar: só quando não está conectado ou quando há entrega esperando o login
  const alerta = !dv.conectado || dv.erro === 'sem_permissao' || (dv.pendente && !tokenOk() && navigator.onLine);
  $('alertaDrive').hidden = !alerta;
  if (alerta) {
    $('alertaTit').textContent = dv.erro === 'sem_permissao' ? 'Falta a permissão do Drive' : dv.conectado ? 'Falta salvar no Drive' : 'Guarde as entregas no seu Google Drive';
    $('alertaTxt').textContent = dv.erro === 'sem_permissao' ? 'Na tela do Google, marque a caixa do Google Drive ("Ver, editar, criar e excluir apenas os arquivos...") e toque em Continuar.' : dv.conectado ? 'Tem entrega nova que ainda não foi para o Drive. Toque abaixo: abre o Google e volta sozinho.'
      : 'Conecte uma vez e o caderno salva sozinho uma cópia no seu Drive a cada entrega. Se trocar de celular, nada se perde.';
    $('alertaBtn').textContent = dv.conectado ? 'Salvar no Drive agora' : 'Conectar ao Google Drive';
  }
}

function iniciarDrive() {
  // pede ao celular para não apagar os dados do caderno sozinho
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().then(p => { protegido = !!p; mostrarArmazenamento(); }); } catch (e) {}
  $('nuvem').addEventListener('click', () => $('tab-lojas').click());
  $('drConectar').addEventListener('click', () => conectarDrive(false));
  $('alertaBtn').addEventListener('click', () => { if (dv.conectado && !tokenOk()) conectarDrive(false); else if (dv.conectado) enviarDrive(); else conectarDrive(false); });
  $('drEnviar').addEventListener('click', () => { dv.pendente = true; if (tokenOk()) enviarDrive(); else conectarDrive(false); });
  $('drRecuperar').addEventListener('click', recuperarDrive);
  $('drDesligar').addEventListener('click', e => {
    const b = e.currentTarget;
    if (b.dataset.certeza !== '1') { b.dataset.certeza = '1'; b.textContent = 'Toque de novo para desconectar'; setTimeout(() => { if (b.isConnected) { b.dataset.certeza = ''; b.textContent = 'Desconectar'; } }, 4000); return; }
    b.dataset.certeza = ''; b.textContent = 'Desconectar';
    dv = {}; salvarDv(); toast('Drive desconectado. As entregas continuam neste celular.');
  });
  addEventListener('online', () => { renderDrive(); enviarDrive(); });
  addEventListener('offline', renderDrive);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { renderDrive(); enviarDrive(); } });
  setInterval(renderDrive, 60000);
  renderDrive();
  if (dv.conectado && dv.pendente) {
    if (tokenOk()) enviarDrive();
    else if (navigator.onLine && DRIVE.CLIENT_ID) {
      // ao abrir o caderno com entrega esperando: renova o acesso sozinho (uma vez por abertura, sem pedir nada se o Google já lembra a conta)
      let ja = false; try { ja = sessionStorage.getItem('caderno-renovou') === '1'; sessionStorage.setItem('caderno-renovou', '1'); } catch (e) { ja = true; }
      if (!ja && dv.erro !== 'interaction_required' && dv.erro !== 'login_required') conectarDrive(true);
    }
  }
}
