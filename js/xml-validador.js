// ========================================
// VALIDADOR DE XML  (rota #/validador-xml)
// Confere se o XML está bem-formado e se há problema de encoding/acentuação
// (ex.: "Ã£" no lugar de "ã"). Vindo do Mobilemed Tools; roda só no navegador.
// ========================================
const XmlValidador = (function () {
    'use strict';

    // "Mojibake": UTF-8 lido como Latin-1/Windows-1252 e salvo de novo como UTF-8
    var MOJIBAKE = [
        ['Ã¡', 'á'], ['Ã©', 'é'], ['Ã­', 'í'], ['Ã³', 'ó'], ['Ãº', 'ú'],
        ['Ã£', 'ã'], ['Ãµ', 'õ'], ['Ã¢', 'â'], ['Ãª', 'ê'], ['Ã´', 'ô'],
        ['Ã§', 'ç'], ['Ã‡', 'Ç'], ['Ã‰', 'É'], ['Ã\u0081', 'Á'], ['Ã“', 'Ó'], ['Ãƒ', 'Ã'],
        ['â€™', '’'], ['â€œ', '“'], ['â€\u009d', '”'], ['â€“', '–'], ['Â ', '(espaço indevido)']
    ];

    function bemFormado(texto) {
        var doc = new DOMParser().parseFromString(texto, 'application/xml');
        var erro = doc.querySelector('parsererror');
        if (erro) {
            var msg = erro.textContent.trim().replace(/\s+/g, ' ');
            // Chrome: "This page contains the following errors: error on line 3 at column 23: ... Below is a rendering..."
            var mc = msg.match(/error on line (\d+) at column (\d+):\s*(.*?)(?:\s*Below is a rendering.*)?$/i);
            if (mc) msg = 'Erro na linha ' + mc[1] + ', coluna ' + mc[2] + ': ' + mc[3]
                .replace(/^Unexpected closing tag: (\S+) != (\S+)/i, 'a tag </$1> fecha, mas a última aberta é <$2>')
                .replace(/^Opening and ending tag mismatch: (\S+) line \d+ and (\S+)/i, 'a tag <$1> foi fechada como </$2>')
                .replace(/^Extra content at the end of the document/i, 'tem conteúdo depois do fim do documento (mais de um elemento raiz?)')
                .replace(/^Premature end of data in tag (\S+).*/i, 'o arquivo terminou antes de fechar a tag <$1>')
                .replace(/^Start tag expected, '<' not found/i, 'não encontrei o começo do XML (falta "<")');
            var m = msg.match(/line\s*(\d+)[^\d]+column\s*(\d+)/i) || msg.match(/linha\s*(\d+)[^\d]+coluna\s*(\d+)/i);
            var linha = m ? parseInt(m[1], 10) : null, coluna = m ? parseInt(m[2], 10) : null;
            return { valido: false, mensagem: msg, linha: linha, coluna: coluna, trecho: linha ? (texto.split('\n')[linha - 1] || '') : '' };
        }
        return { valido: true, raiz: doc.documentElement ? doc.documentElement.tagName : '—', total: doc.getElementsByTagName('*').length };
    }
    function encodingDeclarado(texto) { var m = texto.match(/<\?xml[^>]*encoding=["']([^"']+)["']/i); return m ? m[1] : null; }
    function mojibake(texto) {
        return MOJIBAKE.map(function (p) { return { errado: p[0], certo: p[1], vezes: texto.split(p[0]).length - 1 }; }).filter(function (x) { return x.vezes > 0; });
    }
    function utf8Valido(bytes) {
        if (!bytes) return null;
        try { new TextDecoder('utf-8', { fatal: true }).decode(bytes); return true; } catch (e) { return false; }
    }
    // Conserta os padrões de acentuação corrompida (para baixar uma cópia corrigida)
    function corrigir(texto) {
        MOJIBAKE.forEach(function (p) { if (p[1].charAt(0) !== '(') texto = texto.split(p[0]).join(p[1]); });
        return texto.split('Â ').join(' ');
    }

    function render(el) {
        var esc = Docs.esc.bind(Docs), bytes = null, nomeArq = '';
        el.innerHTML =
            '<h1>Validador de XML</h1>' +
            '<p class="pg-sub">Confere se o XML está <b>bem-formado</b> e se tem problema de <b>encoding/acentuação</b> (ex.: <code>Ã£</code> no lugar de <code>ã</code>). Envie o arquivo para a checagem completa dos bytes, ou só cole o conteúdo. Nada sai do seu navegador.</p>' +
            '<section class="card">' +
              '<div class="fx-acoes"><label class="btn sec fx-arq">Escolher arquivo .xml<input type="file" id="xvArq" accept=".xml,text/xml,application/xml" hidden></label>' +
                '<span class="tag" id="xvNome"></span><span class="ct-espaco"></span>' +
                '<button type="button" class="sec" id="xvLimpar">Limpar</button><button type="button" id="xvValidar">Validar XML</button></div>' +
              '<label for="xvTexto" class="fx-rot">Ou cole o conteúdo do XML</label>' +
              '<textarea id="xvTexto" class="fx-codigo" rows="12" spellcheck="false" placeholder="&lt;?xml version=&quot;1.0&quot; encoding=&quot;UTF-8&quot;?&gt;&#10;&lt;raiz&gt;…&lt;/raiz&gt;"></textarea>' +
            '</section>' +
            '<div id="xvRes" aria-live="polite"></div>';

        var $ = function (id) { return el.querySelector('#' + id); };
        var ta = $('xvTexto'), res = $('xvRes');

        var validar = function () {
            var texto = ta.value;
            if (!texto.trim()) { res.innerHTML = '<p class="fx-st fx-st-aviso">Cole o conteúdo do XML ou escolha um arquivo primeiro.</p>'; return; }
            var wf = bemFormado(texto), enc = encodingDeclarado(texto), u8 = utf8Valido(bytes), mj = mojibake(texto);
            var linha = function (rot, val, cls) { return '<div class="fx-linha-res"><span>' + rot + '</span><b' + (cls ? ' class="' + cls + '"' : '') + '>' + val + '</b></div>'; };
            var h = '';
            // 1. Sintaxe
            h += '<section class="card"><h2 class="fx-tit">Sintaxe</h2>';
            if (wf.valido) {
                h += '<p class="fx-st fx-st-ok">✓ XML bem-formado</p>' + linha('Elemento raiz', esc(wf.raiz)) + linha('Total de elementos', wf.total);
            } else {
                h += '<p class="fx-st fx-st-erro">✕ XML inválido: erro de sintaxe</p><p class="fx-msg">' + esc(wf.mensagem) + '</p>';
                if (wf.linha) h += linha('Onde', 'linha ' + wf.linha + (wf.coluna ? ', coluna ' + wf.coluna : '')) + (wf.trecho ? '<pre class="fx-codigo fx-trecho">' + esc(wf.trecho) + '</pre>' : '');
            }
            h += '</section>';
            // 2. Encoding
            h += '<section class="card"><h2 class="fx-tit">Encoding</h2>' + linha('Declarado no cabeçalho', enc ? esc(enc) : '— não declarado (vale UTF-8)');
            if (u8 === true) h += linha('Bytes do arquivo', '✓ UTF-8 válido', 'fx-ok');
            else if (u8 === false) h += linha('Bytes do arquivo', '✕ não é UTF-8 válido', 'fx-erro') +
                '<p class="fx-st fx-st-aviso">O arquivo provavelmente foi salvo em <b>ISO-8859-1</b> ou <b>Windows-1252</b>. Abra e salve de novo escolhendo <b>UTF-8</b> no editor, ou ajuste o <code>encoding</code> do cabeçalho para o encoding real.</p>';
            else h += linha('Bytes do arquivo', 'envie o arquivo .xml para conferir (texto colado não mostra os bytes originais)', 'fx-mut');
            if (u8 === true && enc && !/^utf-?8$/i.test(enc)) h += '<p class="fx-st fx-st-aviso">O cabeçalho diz <b>' + esc(enc) + '</b>, mas o arquivo está em <b>UTF-8</b>. Os sistemas vão ler a acentuação errada: troque para <code>encoding="UTF-8"</code>.</p>';
            h += '</section>';
            // 3. Acentuação
            h += '<section class="card"><h2 class="fx-tit">Acentuação</h2>';
            if (mj.length) {
                h += '<p class="fx-st fx-st-aviso">⚠ Acentuação corrompida encontrada (' + mj.length + ' tipo' + (mj.length > 1 ? 's' : '') + ')</p>' +
                    mj.map(function (m) { return linha('<code>' + esc(m.errado) + '</code> → deveria ser <code>' + esc(m.certo) + '</code>', m.vezes + '×'); }).join('') +
                    '<div class="fx-acoes"><button type="button" class="sec" id="xvCorrigir">Baixar cópia corrigida</button><span class="tag">Troca os padrões acima e salva em UTF-8. Confira o arquivo antes de usar.</span></div>';
            } else h += '<p class="fx-st fx-st-ok">✓ Nenhuma acentuação corrompida encontrada</p>';
            h += '</section>';
            res.innerHTML = h;
            var bc = $('xvCorrigir');
            if (bc) bc.onclick = function () {
                var txt = corrigir(texto);
                if (/<\?xml[^>]*encoding=/i.test(txt)) txt = txt.replace(/(<\?xml[^>]*encoding=["'])([^"']+)(["'])/i, '$1UTF-8$3');
                var url = URL.createObjectURL(new Blob([txt], { type: 'application/xml;charset=utf-8' })), a = document.createElement('a');
                a.href = url; a.download = (nomeArq ? nomeArq.replace(/\.xml$/i, '') : 'arquivo') + '_corrigido.xml';
                document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
            };
        };

        $('xvArq').onchange = function (e) {
            var f = e.target.files[0]; if (!f) return;
            f.arrayBuffer().then(function (buf) {
                bytes = new Uint8Array(buf); nomeArq = f.name;
                ta.value = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
                $('xvNome').textContent = f.name;
                validar();
            });
        };
        ta.addEventListener('input', function () { bytes = null; nomeArq = ''; $('xvNome').textContent = ''; });   // texto mexido: os bytes do arquivo não valem mais
        $('xvValidar').onclick = validar;
        $('xvLimpar').onclick = function () { bytes = null; nomeArq = ''; ta.value = ''; $('xvArq').value = ''; $('xvNome').textContent = ''; res.innerHTML = ''; ta.focus(); };
    }

    return { render: render, _bemFormado: bemFormado, _mojibake: mojibake, _corrigir: corrigir };
})();