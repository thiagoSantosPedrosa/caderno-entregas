"""Gera index.html (Caderno de Entregas com cópia automática no Google Drive)
a partir de original_artifact.html (a versão publicada como artifact em 16/10/2026).

Rodar: python _build/monta_app.py   (na pasta caderno_entregas_app)
"""
import pathlib, re

RAIZ = pathlib.Path(__file__).resolve().parent.parent
s = (RAIZ / "original_artifact.html").read_text(encoding="utf-8")


def rep(velho, novo, n=1):
    global s
    assert s.count(velho) == n, (s.count(velho), velho[:80])
    s = s.replace(velho, novo)


# ---------- cabeçalho: página própria (fora do artifact), instalável no iPhone ----------
a = s.index("<title>Caderno de Entregas</title>")
s = """<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Caderno de Entregas</title>
<meta name="description" content="Caderno do motoboy: anota as entregas falando, monta a rota no Maps e manda o relatório do acerto no WhatsApp.">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#15201b">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Entregas">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icone-192.png" type="image/png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
""" + s[a + len("<title>Caderno de Entregas</title>"):]
rep('<meta name="claude:viewport-fit-sides" content="cover">\n', "")
# o <body> vem depois do <style> do app
rep('</style>\n\n<div class="app">', '</style>\n</head>\n<body>\n<div class="app">')

# ---------- estilos novos (status do Drive) ----------
rep(".toast{position:fixed;", """.nuvem{display:inline-flex;align-items:center;gap:6px;margin-top:6px;font-size:.85rem;font-weight:700;color:var(--muted);background:transparent;border:0;padding:0;min-height:0;text-align:left}
.nuvem .bola{width:10px;height:10px;border-radius:50%;background:var(--muted);flex:none}
.nuvem.ok .bola{background:var(--ok)} .nuvem.ok{color:var(--ok)}
.nuvem.espera .bola{background:var(--money)} .nuvem.espera{color:var(--money)}
.nuvem.mal .bola{background:var(--bad)} .nuvem.mal{color:var(--bad)}
.alerta-drive{border-color:var(--money);background:var(--money-soft)}
.alerta-drive p{margin:0;color:var(--ink)}
.drive-status{display:flex;flex-direction:column;gap:4px;padding:10px 12px;border-radius:10px;background:var(--bg);border:1.5px solid var(--line)}
.drive-status b{font-size:1rem}
details.manual summary{cursor:pointer;font-weight:700;color:var(--accent);min-height:40px;display:flex;align-items:center}
details.manual[open]{display:flex;flex-direction:column;gap:10px}
.toast{position:fixed;""")

# ---------- topo: status do Drive embaixo do título ----------
rep("""      <div class="sub">Fale ou digite cada entrega. No acerto, o relatório sai pronto.</div>
    </div>""", """      <div class="sub">Fale ou digite cada entrega. No acerto, o relatório sai pronto.</div>
      <button type="button" class="nuvem" id="nuvem"><span class="bola" aria-hidden="true"></span><span id="nuvemTxt">Google Drive</span></button>
    </div>""")

# ---------- aba Lançar: aviso para conectar o Drive ----------
rep("""  <section id="sec-lancar" role="tabpanel" aria-labelledby="tab-lancar" class="app" style="gap:16px">
""", """  <section id="sec-lancar" role="tabpanel" aria-labelledby="tab-lancar" class="app" style="gap:16px">
    <div class="card alerta-drive" id="alertaDrive" hidden>
      <h2 id="alertaTit">Guarde as entregas no seu Google Drive</h2>
      <p id="alertaTxt">Conecte uma vez e o caderno salva sozinho uma cópia no seu Drive a cada entrega. Se trocar de celular, nada se perde.</p>
      <button type="button" class="primary" id="alertaBtn">Conectar ao Google Drive</button>
    </div>
""")

# ---------- aba Lojas: cartão do Drive no lugar da cópia manual ----------
a = s.index("""    <div class="card">
      <h2>Cópia de segurança</h2>""")
b = s.index("</section>", a)
s = s[:a] + """    <div class="card" id="cardDrive">
      <h2>Cópia no Google Drive</h2>
      <p class="sub" style="margin:0">O caderno guarda as entregas neste celular e manda uma cópia para o <strong>seu</strong> Google Drive a cada entrega salva, sozinho. O caderno só enxerga o arquivo dele no seu Drive, nada mais.</p>
      <div class="drive-status" id="driveStatus"></div>
      <div class="linha">
        <button type="button" class="primary" id="drConectar">Conectar ao Google Drive</button>
        <button type="button" id="drEnviar" hidden>Salvar no Drive agora</button>
      </div>
      <div class="linha">
        <button type="button" id="drRecuperar" hidden>Recuperar do Drive</button>
        <button type="button" class="ghost danger" id="drDesligar" hidden>Desconectar</button>
      </div>
      <p class="sub" id="armazenamento" style="margin:0"></p>
      <details class="manual">
        <summary>Cópia de segurança pelo WhatsApp (jeito antigo)</summary>
        <p class="sub" style="margin:0">Use para trazer as entregas do caderno antigo: no caderno antigo, toque em Copiar cópia de segurança; aqui, cole no campo abaixo e toque em Restaurar.</p>
        <button type="button" id="bkCopiar">Copiar cópia de segurança</button>
        <label class="f" for="bkTexto">Restaurar: cole aqui a cópia de segurança<textarea id="bkTexto" rows="3"></textarea></label>
        <button type="button" id="bkRestaurar">Restaurar</button>
      </details>
    </div>
  """ + s[b:]

# ---------- salvar() também agenda a cópia no Drive ----------
rep("function salvar() { try { localStorage.setItem(CHAVE, JSON.stringify(st)); armazenamentoOk = true; } catch (e) { armazenamentoOk = false; } mostrarArmazenamento(); }",
    "function salvarLocal() { try { localStorage.setItem(CHAVE, JSON.stringify(st)); armazenamentoOk = true; } catch (e) { armazenamentoOk = false; } mostrarArmazenamento(); }\n"
    "function salvar() { salvarLocal(); agendarDrive(); }")

rep("""    ? `${st.entregas.length} entrega(s) guardada(s) neste celular.`""",
    """    ? `${st.entregas.length} entrega(s) guardada(s) neste celular${protegido ? ' (protegido contra limpeza automática)' : ''}.`""")

# restaurar do texto: junta e salva (já reaproveita a função de juntar do Drive)
a = s.index("$('bkRestaurar').addEventListener('click', () => {")
b = s.index("});\n", s.index("catch (e) { toast('Esse texto não é uma cópia de segurança do caderno.'); }", a)) + 4
s = s[:a] + """$('bkRestaurar').addEventListener('click', () => {
  try {
    const dados = JSON.parse($('bkTexto').value.trim().replace(/^CADERNO-ENTREGAS\\s*/, ''));
    if (!Array.isArray(dados.entregas) || !Array.isArray(dados.lojas)) throw new Error();
    const novas = juntar(dados);
    salvar(); renderTudo(); $('bkTexto').value = ''; toast(`${novas} entrega(s) recuperada(s)`);
  } catch (e) { toast('Esse texto não é uma cópia de segurança do caderno.'); }
});
""" + s[b:]

# ---------- módulo do Drive ----------
DRIVE_JS = (RAIZ / "_build" / "drive.js").read_text(encoding="utf-8")
rep("let tt; function toast(", DRIVE_JS + "\nlet tt; function toast(")
rep("preencherPeriodos();\nrenderTudo();\n</script>",
    "preencherPeriodos();\nlerRetornoGoogle();\nrenderTudo();\niniciarDrive();\n"
    "if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});\n</script>")

# ---------- tutorial de boas-vindas (01/12/2026) ----------
rep(".toast{position:fixed;", """.tutorial{position:fixed;inset:0;z-index:50;background:rgba(10,16,13,.72);display:flex;align-items:center;justify-content:center;padding:16px}
.tutorial[hidden]{display:none}
.tut-cartao{width:100%;max-width:440px;max-height:calc(100dvh - 32px);overflow:auto;background:var(--surface);color:var(--ink);border-radius:20px;padding:28px 22px 18px;display:flex;flex-direction:column;gap:14px;box-shadow:0 20px 60px rgba(0,0,0,.35);touch-action:pan-y}
.tut-cartao.entra{animation:tutEntra .25s ease-out}
@keyframes tutEntra{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.tut-ico{font-size:3rem;line-height:1;text-align:center}
.tut-cartao h2{font-size:1.7rem;text-align:center}
.tut-txt{margin:0;font-size:1.05rem;line-height:1.5}
.tut-ex{display:block;margin:10px 0;padding:10px 12px;border-radius:10px;background:var(--accent-soft);color:var(--ink);font-style:italic}
.tut-aviso{display:block;margin-top:12px;padding:10px 12px;border-radius:10px;background:var(--money-soft);color:var(--ink);border:1.5px solid var(--money)}
.tut-pontos{display:flex;justify-content:center;gap:8px;padding:4px 0}
.tut-pontos span{width:9px;height:9px;border-radius:50%;background:var(--line)}
.tut-pontos span.on{background:var(--accent);width:24px;border-radius:5px}
.tut-botoes{display:flex;gap:10px;align-items:center}
.tut-botoes .primary{flex:1}
@media (prefers-reduced-motion:reduce){.tut-cartao.entra{animation:none}}
.toast{position:fixed;""")
rep('<div class="toast" id="toast" hidden></div>', """<div class="tutorial" id="tutorial" role="dialog" aria-modal="true" aria-labelledby="tutTit" hidden>
  <div class="tut-cartao" id="tutCartao">
    <div class="tut-ico" id="tutIco" aria-hidden="true"></div>
    <h2 id="tutTit"></h2>
    <p class="tut-txt" id="tutTxt"></p>
    <div class="tut-pontos" id="tutPontos" role="img"></div>
    <div class="tut-botoes">
      <button type="button" class="ghost" id="tutVoltar">Voltar</button>
      <button type="button" class="primary" id="tutProx">Próximo</button>
    </div>
    <button type="button" class="ghost" id="tutPular">Pular</button>
    <button type="button" class="ghost" id="tutDepois" hidden>Agora não</button>
  </div>
</div>
<div class="toast" id="toast" hidden></div>""")
rep('      <details class="manual">', '      <button type="button" class="ghost" id="verTutorial">Ver o tutorial de novo</button>\n      <details class="manual">')
TUTORIAL_JS = (RAIZ / "_build" / "tutorial.js").read_text(encoding="utf-8")
rep("let tt; function toast(", TUTORIAL_JS + "\nlet tt; function toast(")
rep("iniciarDrive();\n", "iniciarDrive();\niniciarTutorial();\n")

(RAIZ / "index.html").write_text(s, encoding="utf-8")
print("index.html:", len(s), "bytes")
