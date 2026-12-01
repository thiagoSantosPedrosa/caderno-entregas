# Caderno de Entregas

App de celular para o motoboy: anota as entregas falando, monta a rota no Google Maps e manda o relatório do acerto no WhatsApp.

- As entregas ficam no celular e uma cópia vai sozinha para o Google Drive do motoboy (arquivo `Caderno de Entregas - backup.json`).
- O acesso ao Drive usa o escopo `drive.file`: o app só enxerga o arquivo que ele mesmo criou.

## Como mexer

O `index.html` é gerado por `_build/monta_app.py` a partir de `original_artifact.html` + `_build/drive.js`.
Ícones, manifest e `sw.js` saem de `_build/extras.py`.

O ID do cliente do Google fica em `_build/drive.js` (`DRIVE.CLIENT_ID`).
