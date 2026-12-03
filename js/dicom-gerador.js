// ========================================
// GERAR DICOM DE TESTE  (rota #/gerar-dicom)
// Cria um arquivo .dcm sintético (imagem padrão + dados fictícios) para testar
// o envio ao PACS / Router sem usar dado real de paciente.
// SOP Class: Secondary Capture Image Storage · Explicit VR Little Endian.
// Vindo do Mobilemed Tools; tudo roda no navegador, nada é enviado.
// ========================================
const DicomGerador = (function () {
    'use strict';

    // ── Codificação binária (Explicit VR Little Endian) ──────────────────────
    function strBytes(str) {
        str = str || '';
        var arr = new Uint8Array(str.length);
        for (var i = 0; i < str.length; i++) arr[i] = str.charCodeAt(i) & 0xFF;   // ISO_IR 100 (Latin-1): mantém acentos
        return arr;
    }
    function padPar(bytes, pad) {
        if (bytes.length % 2 === 0) return bytes;
        var out = new Uint8Array(bytes.length + 1); out.set(bytes); out[bytes.length] = pad; return out;
    }
    function strVal(str, vr) { return padPar(strBytes(str || ''), vr === 'UI' ? 0x00 : 0x20); }
    function UL(v) { var b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v, true); return b; }
    function US(v) { var b = new Uint8Array(2); new DataView(b.buffer).setUint16(0, v, true); return b; }
    function elemento(grupo, elem, vr, valor) {
        var longo = ['OB', 'OW', 'OF', 'SQ', 'UT', 'UN', 'UC', 'UR'].indexOf(vr) !== -1;
        var cab = longo ? 12 : 8, buf = new Uint8Array(cab + valor.length), dv = new DataView(buf.buffer);
        dv.setUint16(0, grupo, true); dv.setUint16(2, elem, true);
        buf[4] = vr.charCodeAt(0); buf[5] = vr.charCodeAt(1);
        if (longo) { dv.setUint16(6, 0, true); dv.setUint32(8, valor.length, true); buf.set(valor, 12); }
        else { dv.setUint16(6, valor.length, true); buf.set(valor, 8); }
        return buf;
    }
    function juntar(lista) {
        var total = lista.reduce(function (s, a) { return s + a.length; }, 0), out = new Uint8Array(total), o = 0;
        lista.forEach(function (a) { out.set(a, o); o += a.length; });
        return out;
    }
    // UID no formato 2.25.<inteiro do UUID> (raiz da própria norma DICOM PS3.5 Anexo B)
    function gerarUID() {
        var hex = '';
        if (window.crypto && crypto.randomUUID) hex = crypto.randomUUID().replace(/-/g, '');
        else for (var i = 0; i < 32; i++) hex += Math.floor(Math.random() * 16).toString(16);
        try { return '2.25.' + BigInt('0x' + hex).toString(); }
        catch (e) { return '2.25.' + Date.now() + Math.floor(Math.random() * 1e9); }
    }
    function novoAccession() { return 'TEST' + (Math.floor(Math.random() * 900000000) + 100000000); }
    function hoje() { var d = new Date(); return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); }
    function agora() { var d = new Date(); return String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0') + String(d.getSeconds()).padStart(2, '0'); }

    // ── Imagem sintética ─────────────────────────────────────────────────────
    function pintar(ctx, W, H, padrao) {
        if (padrao === 'cinza') { ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H); }
        else if (padrao === 'gradiente') {
            var g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#000'); g.addColorStop(1, '#fff');
            ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        } else {
            var t = Math.max(8, Math.floor(W / 16));
            for (var y = 0; y < H; y += t) for (var x = 0; x < W; x += t) {
                ctx.fillStyle = ((x / t) + (y / t)) % 2 === 0 ? '#e0e0e0' : '#404040'; ctx.fillRect(x, y, t, t);
            }
        }
    }

    // Monta o arquivo .dcm completo a partir dos campos (exposto para testes)
    function montar(c) {
        var tam = c.tamanho;
        var cv = document.createElement('canvas'); cv.width = tam; cv.height = tam;
        var ctx = cv.getContext('2d', { willReadFrequently: true });
        pintar(ctx, tam, tam, c.padrao);
        var img = ctx.getImageData(0, 0, tam, tam).data, px = new Uint8Array(tam * tam);
        for (var i = 0, p = 0; i < img.length; i += 4, p++) px[p] = Math.round(0.299 * img[i] + 0.587 * img[i + 1] + 0.114 * img[i + 2]);
        px = padPar(px, 0x00);

        var sopClass = '1.2.840.10008.5.1.4.1.1.7';     // Secondary Capture Image Storage
        var ts = '1.2.840.10008.1.2.1';                   // Explicit VR Little Endian
        var uid = { sop: gerarUID(), estudo: gerarUID(), serie: gerarUID(), impl: gerarUID() };

        var dados = juntar([
            elemento(0x0008, 0x0005, 'CS', strVal('ISO_IR 100', 'CS')),
            elemento(0x0008, 0x0016, 'UI', strVal(sopClass, 'UI')),
            elemento(0x0008, 0x0018, 'UI', strVal(uid.sop, 'UI')),
            elemento(0x0008, 0x0020, 'DA', strVal(c.dataEstudo, 'DA')),
            elemento(0x0008, 0x0030, 'TM', strVal(c.horaEstudo, 'TM')),
            elemento(0x0008, 0x0050, 'SH', strVal(c.accession, 'SH')),
            elemento(0x0008, 0x0060, 'CS', strVal(c.modalidade, 'CS')),
            elemento(0x0008, 0x0070, 'LO', strVal(c.fabricante, 'LO')),
            elemento(0x0008, 0x0080, 'LO', strVal(c.instituicao, 'LO')),
            elemento(0x0008, 0x0090, 'PN', strVal(c.solicitante, 'PN')),
            elemento(0x0008, 0x1010, 'SH', strVal(c.estacao, 'SH')),
            elemento(0x0008, 0x1030, 'LO', strVal(c.descricao, 'LO')),
            elemento(0x0010, 0x0010, 'PN', strVal(c.paciente, 'PN')),
            elemento(0x0010, 0x0020, 'LO', strVal(c.pacienteId, 'LO')),
            elemento(0x0010, 0x0030, 'DA', strVal(c.nascimento, 'DA')),
            elemento(0x0010, 0x0040, 'CS', strVal(c.sexo, 'CS')),
            elemento(0x0020, 0x000D, 'UI', strVal(uid.estudo, 'UI')),
            elemento(0x0020, 0x000E, 'UI', strVal(uid.serie, 'UI')),
            elemento(0x0020, 0x0010, 'SH', strVal('1', 'SH')),
            elemento(0x0020, 0x0011, 'IS', strVal('1', 'IS')),
            elemento(0x0020, 0x0013, 'IS', strVal('1', 'IS')),
            elemento(0x0028, 0x0002, 'US', US(1)),
            elemento(0x0028, 0x0004, 'CS', strVal('MONOCHROME2', 'CS')),
            elemento(0x0028, 0x0010, 'US', US(tam)),
            elemento(0x0028, 0x0011, 'US', US(tam)),
            elemento(0x0028, 0x0100, 'US', US(8)),
            elemento(0x0028, 0x0101, 'US', US(8)),
            elemento(0x0028, 0x0102, 'US', US(7)),
            elemento(0x0028, 0x0103, 'US', US(0)),
            elemento(0x7FE0, 0x0010, 'OB', px)
        ]);
        var meta = juntar([
            elemento(0x0002, 0x0001, 'OB', new Uint8Array([0x00, 0x01])),
            elemento(0x0002, 0x0002, 'UI', strVal(sopClass, 'UI')),
            elemento(0x0002, 0x0003, 'UI', strVal(uid.sop, 'UI')),
            elemento(0x0002, 0x0010, 'UI', strVal(ts, 'UI')),
            elemento(0x0002, 0x0012, 'UI', strVal(uid.impl, 'UI')),
            elemento(0x0002, 0x0013, 'SH', strVal('ONELAUDOSTOOLS', 'SH'))
        ]);
        var preambulo = new Uint8Array(132); preambulo.set(strBytes('DICM'), 128);
        return { bytes: juntar([preambulo, elemento(0x0002, 0x0000, 'UL', UL(meta.length)), meta, dados]), uid: uid };
    }

    var MODALIDADES = [['CR', 'CR — Radiografia computadorizada'], ['DX', 'DX — Raio-X digital'], ['CT', 'CT — Tomografia'], ['MR', 'MR — Ressonância'],
                       ['US', 'US — Ultrassom'], ['MG', 'MG — Mamografia'], ['NM', 'NM — Medicina nuclear'], ['PT', 'PT — PET'], ['SC', 'SC — Captura secundária'], ['OT', 'OT — Outro']];

    function render(el) {
        var esc = Docs.esc.bind(Docs), d = hoje();
        el.innerHTML =
            '<h1>Gerar DICOM de teste</h1>' +
            '<p class="pg-sub">Cria um arquivo <code>.dcm</code> com uma imagem padrão e dados fictícios, para testar o envio ao PACS ou ao Router <b>sem usar exame de paciente</b>. Tudo é feito no seu navegador: nada é enviado para a internet.</p>' +
            '<div class="fx-grade">' +
            '<div class="fx-col">' +
              '<section class="card"><h2 class="fx-tit">Paciente</h2><div class="fx-campos">' +
                '<label>Nome do paciente<input type="text" id="dgPaciente" placeholder="Ex.: TESTE^PACIENTE"></label>' +
                '<label>ID do paciente<input type="text" id="dgPacienteId" placeholder="Gerado sozinho se ficar vazio"></label>' +
                '<label><span>Data de nascimento <small>(opcional)</small></span><input type="date" id="dgNasc"></label>' +
                '<label>Sexo<select id="dgSexo"><option value="O">Outro / não informado</option><option value="M">Masculino</option><option value="F">Feminino</option></select></label>' +
              '</div><p class="tag">No DICOM o nome vai como <code>SOBRENOME^NOME</code>.</p></section>' +
              '<section class="card"><h2 class="fx-tit">Estudo</h2><div class="fx-campos">' +
                '<label>Modalidade<select id="dgModalidade">' + MODALIDADES.map(function (m) { return '<option value="' + m[0] + '"' + (m[0] === 'CR' ? ' selected' : '') + '>' + m[1] + '</option>'; }).join('') + '</select></label>' +
                '<label>Accession Number<span class="fx-linha"><input type="text" id="dgAccession" value="' + novoAccession() + '"><button type="button" class="sec fx-ico" id="dgNovoAcc" title="Gerar outro número" aria-label="Gerar outro Accession Number"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg></button></span></label>' +
                '<label>Data do estudo<input type="date" id="dgData" value="' + d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6) + '"></label>' +
                '<label><span>Hora do estudo <small>(opcional)</small></span><input type="time" id="dgHora"></label>' +
                '<label class="fx-largo">Descrição do estudo<input type="text" id="dgDesc" placeholder="Ex.: Estudo de teste — Onelaudos Tools"></label>' +
                '<label class="fx-largo"><span>Médico solicitante <small>(opcional)</small></span><input type="text" id="dgSolic" placeholder="Ex.: TESTE^MEDICO"></label>' +
              '</div></section>' +
              '<section class="card"><h2 class="fx-tit">Equipamento / instituição</h2><div class="fx-campos">' +
                '<label>Instituição<input type="text" id="dgInst" placeholder="Ex.: Onelaudos Tools"></label>' +
                '<label>Station Name<input type="text" id="dgEstacao" placeholder="Ex.: ONELAUDOSTOOLS" maxlength="16"></label>' +
                '<label class="fx-largo">Fabricante<input type="text" id="dgFab" placeholder="Ex.: Onelaudos Tools Test Generator"></label>' +
              '</div></section>' +
            '</div>' +
            '<div class="fx-col fx-lado">' +
              '<section class="card"><h2 class="fx-tit">Imagem</h2><div class="fx-campos">' +
                '<label>Padrão<select id="dgPadrao"><option value="cinza">Cinza sólido</option><option value="gradiente">Gradiente</option><option value="xadrez" selected>Xadrez</option></select></label>' +
                '<label>Tamanho<select id="dgTam"><option value="256">256 × 256</option><option value="512" selected>512 × 512</option><option value="1024">1024 × 1024</option></select></label>' +
              '</div><canvas id="dgPrevia" class="fx-previa" width="180" height="180" role="img" aria-label="Prévia da imagem"></canvas></section>' +
              '<button type="button" id="dgGerar" class="fx-gerar">Gerar e baixar o .dcm</button>' +
              '<div id="dgInfo" aria-live="polite"></div>' +
            '</div></div>';

        var $ = function (id) { return el.querySelector('#' + id); };
        var previa = function () { var c = $('dgPrevia'); pintar(c.getContext('2d'), c.width, c.height, $('dgPadrao').value); };
        previa();
        $('dgPadrao').onchange = previa;
        $('dgNovoAcc').onclick = function () { $('dgAccession').value = novoAccession(); };
        $('dgGerar').onclick = function () {
            var v = function (id) { return ($(id).value || '').trim(); };
            var c = {
                tamanho: parseInt($('dgTam').value, 10), padrao: $('dgPadrao').value,
                paciente: v('dgPaciente') || 'TESTE^PACIENTE', pacienteId: v('dgPacienteId') || ('TESTE' + Date.now()),
                nascimento: v('dgNasc').replace(/-/g, ''), sexo: v('dgSexo') || 'O', modalidade: v('dgModalidade') || 'OT',
                accession: v('dgAccession') || novoAccession(), descricao: v('dgDesc') || 'Estudo de teste — Onelaudos Tools',
                solicitante: v('dgSolic'), instituicao: v('dgInst') || 'Onelaudos Tools', estacao: (v('dgEstacao') || 'ONELAUDOSTOOLS').slice(0, 16),
                fabricante: v('dgFab') || 'Onelaudos Tools Test Generator',
                dataEstudo: v('dgData') ? v('dgData').replace(/-/g, '') : hoje(), horaEstudo: v('dgHora') ? v('dgHora').replace(/:/g, '') + '00' : agora()
            };
            var r = montar(c);
            var url = URL.createObjectURL(new Blob([r.bytes], { type: 'application/dicom' })), a = document.createElement('a');
            a.href = url; a.download = 'Teste_DICOM_' + c.pacienteId.replace(/[^a-zA-Z0-9]/g, '_') + '.dcm';
            document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
            var linha = function (rot, val) { return '<div class="fx-uid"><span>' + rot + '</span><code>' + esc(val) + '</code><button type="button" class="sec fx-copiar" data-copiar="' + esc(val) + '">Copiar</button></div>'; };
            $('dgInfo').innerHTML = '<section class="card fx-ok-box"><h2 class="fx-tit">Arquivo baixado</h2>' +
                '<p class="tag">' + esc(a.download) + ' · ' + c.modalidade + ' · ' + c.tamanho + '×' + c.tamanho + '. Use estes dados para achar o exame no PACS:</p>' +
                linha('Paciente', c.paciente) + linha('ID do paciente', c.pacienteId) + linha('Accession Number', c.accession) +
                linha('Study Instance UID', r.uid.estudo) + linha('Series Instance UID', r.uid.serie) + linha('SOP Instance UID', r.uid.sop) + '</section>';
            $('dgAccession').value = novoAccession();   // o próximo arquivo já sai com outro número
        };
        $('dgInfo').addEventListener('click', function (e) {
            var b = e.target.closest('[data-copiar]'); if (!b) return;
            navigator.clipboard.writeText(b.dataset.copiar).then(function () { var t = b.textContent; b.textContent = 'Copiado!'; setTimeout(function () { b.textContent = t; }, 1200); });
        });
    }

    return { render: render, _montar: montar };
})();