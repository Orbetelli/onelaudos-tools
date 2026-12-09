// ========================================
// LOGO DA UNIDADE — padrão 200×200  (rota #/logo-unidade)
// Gera a imagem no tamanho usado no painel da unidade: importando a logo que a
// unidade já tem ou criando uma simples com o nome/iniciais. Vindo do Mobilemed
// Tools; tudo roda no navegador.
// ========================================
const LogoUnidade = (function () {
    'use strict';
    var TAM = 200;
    var CORES = [['#11998e', 'Verde-água'], ['#2b6cb0', 'Azul'], ['#7c3aed', 'Roxo'], ['#dc2626', 'Vermelho'],
                 ['#ea580c', 'Laranja'], ['#16a34a', 'Verde'], ['#0f172a', 'Marinho'], ['#64748b', 'Cinza']];

    function iniciais(nome) {
        var p = nome.trim().split(/\s+/).filter(Boolean);
        if (!p.length) return '';
        if (p.length === 1) return p[0].substring(0, 2).toUpperCase();
        // ignora "de", "da", "do"... (Clínica de Imagem → CI)
        var fortes = p.filter(function (x) { return !/^(d[aeo]s?|e)$/i.test(x); });
        if (fortes.length < 2) fortes = p;
        return (fortes[0][0] + fortes[1][0]).toUpperCase();
    }
    function quebrar(ctx, texto, max) {
        var linhas = [], atual = '';
        texto.split(/\s+/).forEach(function (p) {
            var t = atual ? atual + ' ' + p : p;
            if (ctx.measureText(t).width > max && atual) { linhas.push(atual); atual = p; } else atual = t;
        });
        if (atual) linhas.push(atual);
        return linhas;
    }
    // Luminância (WCAG): texto preto ou branco conforme o fundo
    function contraste(hex) {
        hex = (hex || '#ffffff').replace('#', '');
        if (hex.length === 3) hex = hex.split('').map(function (c) { return c + c; }).join('');
        var lin = function (c) { return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
        var L = 0.2126 * lin(parseInt(hex.substr(0, 2), 16) / 255) + 0.7152 * lin(parseInt(hex.substr(2, 2), 16) / 255) + 0.0722 * lin(parseInt(hex.substr(4, 2), 16) / 255);
        return L > 0.5 ? '#111111' : '#ffffff';
    }
    function nomeArquivo(nome, padrao) {
        var n = String(nome || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
        return 'Logo_' + (n || padrao) + '_200x200.png';
    }
    function baixar(canvas, nome) {
        canvas.toBlob(function (blob) {
            var url = URL.createObjectURL(blob), a = document.createElement('a');
            a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
            setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        }, 'image/png');
    }

    function render(el) {
        var esc = Docs.esc.bind(Docs), img = null, modo = 'importar';
        el.innerHTML =
            '<h1>Logo da unidade</h1>' +
            '<p class="pg-sub">Gera a logo já no padrão <b>200 × 200</b> usado no painel da unidade. Importe a logo que a unidade já tem ou crie uma simples com o nome. Nada sai do seu navegador.</p>' +
            '<div class="pw-tabs" role="tablist" aria-label="Como fazer a logo">' +
              '<button type="button" class="pw-tab active" role="tab" aria-selected="true" data-modo="importar">Importar logo</button>' +
              '<button type="button" class="pw-tab" role="tab" aria-selected="false" data-modo="manual">Criar com o nome</button></div>' +
            '<div class="fx-grade">' +
            '<div class="fx-col">' +
              // Importar
              '<section class="card" id="luImportar">' +
                '<label class="lu-soltar" id="luSoltar"><input type="file" id="luArq" accept="image/*" hidden>' +
                  '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 20h16"/></svg>' +
                  '<strong id="luArqNome">Escolher ou arrastar a logo da unidade</strong><span class="tag">PNG, JPG, SVG ou WebP</span></label>' +
                '<div class="fx-campos" style="margin-top:14px">' +
                  '<label class="fx-largo"><span>Nome da unidade <small>(opcional, só para o nome do arquivo)</small></span><input type="text" id="luImpNome" placeholder="Ex.: Digimax"></label>' +
                  '<label><span>Margem interna: <b id="luMargemVal">13 px</b></span><input type="range" id="luMargem" min="0" max="50" value="13"></label>' +
                  '<div class="lu-campo"><span>Fundo</span><span class="lu-fundo"><label class="pw-check"><input type="checkbox" id="luTransp" checked> Transparente</label><input type="color" id="luImpCor" value="#ffffff" disabled aria-label="Cor de fundo"></span></div>' +
                '</div><p class="tag">A margem é o espaço entre a logo e a borda do quadrado.</p>' +
              '</section>' +
              // Manual
              '<section class="card" id="luManual" hidden>' +
                '<div class="fx-campos">' +
                  '<label class="fx-largo">Nome da unidade<input type="text" id="luNome" placeholder="Ex.: Clínica São José"></label>' +
                  '<label>Mostrar<select id="luTexto"><option value="iniciais">Iniciais (ex.: CS)</option><option value="completo">Nome completo</option></select></label>' +
                  '<label>Cor do texto<select id="luCorModo"><option value="auto">Automática (contraste)</option><option value="custom">Escolher</option></select></label>' +
                  '<label id="luCorTextoRot" hidden>Cor do texto<input type="color" id="luCorTexto" value="#ffffff"></label>' +
                '</div>' +
                '<div class="lu-cores"><span class="tag">Cor de fundo</span>' +
                  CORES.map(function (c, i) { return '<button type="button" class="lu-cor' + (i === 0 ? ' ativo' : '') + '" data-cor="' + c[0] + '" style="background:' + c[0] + '" title="' + c[1] + '" aria-label="' + c[1] + '"></button>'; }).join('') +
                  '<input type="color" id="luCorFundo" value="#11998e" aria-label="Outra cor de fundo" title="Outra cor">' +
                '</div>' +
              '</section>' +
            '</div>' +
            '<div class="fx-col fx-lado">' +
              '<section class="card lu-previa"><h2 class="fx-tit">Prévia (200 × 200)</h2>' +
                '<div class="lu-xadrez"><canvas id="luCanvas" width="200" height="200" role="img" aria-label="Prévia da logo"></canvas></div>' +
                '<p class="tag" id="luDica">Escolha a imagem da logo.</p></section>' +
              '<button type="button" id="luBaixar" class="fx-gerar">Baixar logo 200 × 200</button>' +
            '</div></div>';

        var $ = function (id) { return el.querySelector('#' + id); };
        var cv = $('luCanvas'), ctx = cv.getContext('2d');

        function desenharImportar() {
            ctx.clearRect(0, 0, TAM, TAM);
            if (!$('luTransp').checked) { ctx.fillStyle = $('luImpCor').value; ctx.fillRect(0, 0, TAM, TAM); }
            if (!img) { $('luDica').textContent = 'Escolha a imagem da logo.'; return; }
            var m = parseInt($('luMargem').value, 10) || 0, livre = TAM - m * 2;
            var r = Math.min(livre / img.width, livre / img.height), w = img.width * r, h = img.height * r;
            ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, (TAM - w) / 2, (TAM - h) / 2, w, h);
            $('luDica').textContent = 'Original: ' + img.width + ' × ' + img.height + ' px.' + (Math.max(img.width, img.height) < 150 ? ' A imagem é pequena e pode ficar borrada.' : '');
        }
        function desenharManual() {
            var bg = $('luCorFundo').value, nome = $('luNome').value.trim();
            ctx.clearRect(0, 0, TAM, TAM); ctx.fillStyle = bg; ctx.fillRect(0, 0, TAM, TAM);
            ctx.fillStyle = $('luCorModo').value === 'custom' ? $('luCorTexto').value : contraste(bg);
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            var fonte = '"Segoe UI", Inter, Arial, sans-serif';
            if (!nome) { ctx.globalAlpha = 0.55; ctx.font = '22px ' + fonte; ctx.fillText('Sem nome', TAM / 2, TAM / 2); ctx.globalAlpha = 1; $('luDica').textContent = 'Digite o nome da unidade.'; return; }
            if ($('luTexto').value === 'iniciais') {
                ctx.font = 'bold 73px ' + fonte; ctx.fillText(iniciais(nome), TAM / 2, TAM / 2 + 7);
            } else {
                var tamF = 33, linhas;
                while (true) {
                    ctx.font = 'bold ' + tamF + 'px ' + fonte;
                    linhas = quebrar(ctx, nome, TAM - 27);
                    var larga = linhas.some(function (l) { return ctx.measureText(l).width > TAM - 27; });
                    if ((linhas.length <= 3 && !larga) || tamF <= 13) break;
                    tamF--;
                }
                var alt = tamF + 8, y0 = TAM / 2 - (linhas.length - 1) * alt / 2;
                linhas.forEach(function (l, i) { ctx.fillText(l, TAM / 2, y0 + i * alt); });
            }
            $('luDica').textContent = 'Pronto para baixar.';
        }
        function desenhar() { if (modo === 'importar') desenharImportar(); else desenharManual(); }

        function carregar(file) {
            if (!file || !/^image\//.test(file.type)) { $('luDica').textContent = 'Esse arquivo não é uma imagem.'; return; }
            var r = new FileReader();
            r.onload = function (ev) {
                var i = new Image();
                i.onload = function () { img = i; $('luArqNome').textContent = file.name; if (!$('luImpNome').value) $('luImpNome').value = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '); desenhar(); };
                i.onerror = function () { $('luDica').textContent = 'Não consegui abrir essa imagem.'; };
                i.src = ev.target.result;
            };
            r.readAsDataURL(file);
        }

        el.querySelectorAll('[data-modo]').forEach(function (b) {
            b.onclick = function () {
                modo = b.dataset.modo;
                el.querySelectorAll('[data-modo]').forEach(function (x) { var on = x === b; x.classList.toggle('active', on); x.setAttribute('aria-selected', String(on)); });
                $('luImportar').hidden = modo !== 'importar'; $('luManual').hidden = modo !== 'manual';
                desenhar();
            };
        });
        $('luArq').onchange = function (e) { carregar(e.target.files[0]); };
        var zona = $('luSoltar');
        ['dragenter', 'dragover'].forEach(function (t) { zona.addEventListener(t, function (e) { e.preventDefault(); zona.classList.add('arrastando'); }); });
        ['dragleave', 'drop'].forEach(function (t) { zona.addEventListener(t, function (e) { e.preventDefault(); zona.classList.remove('arrastando'); }); });
        zona.addEventListener('drop', function (e) { if (e.dataTransfer.files[0]) carregar(e.dataTransfer.files[0]); });
        $('luMargem').oninput = function () { $('luMargemVal').textContent = this.value + ' px'; desenhar(); };
        $('luTransp').onchange = function () { $('luImpCor').disabled = this.checked; desenhar(); };
        $('luImpCor').oninput = desenhar;
        ['luNome', 'luCorTexto', 'luCorFundo'].forEach(function (id) { $(id).oninput = function () { if (id === 'luCorFundo') el.querySelectorAll('.lu-cor').forEach(function (c) { c.classList.remove('ativo'); }); desenhar(); }; });
        $('luTexto').onchange = desenhar;
        $('luCorModo').onchange = function () { $('luCorTextoRot').hidden = this.value !== 'custom'; desenhar(); };
        el.querySelectorAll('.lu-cor').forEach(function (c) {
            c.onclick = function () { $('luCorFundo').value = c.dataset.cor; el.querySelectorAll('.lu-cor').forEach(function (x) { x.classList.toggle('ativo', x === c); }); desenhar(); };
        });
        $('luBaixar').onclick = function () {
            if (modo === 'importar') {
                if (!img) { $('luDica').textContent = 'Escolha a imagem da logo primeiro.'; $('luArq').click(); return; }
                baixar(cv, nomeArquivo($('luImpNome').value, 'logo'));
            } else {
                if (!$('luNome').value.trim()) { $('luDica').textContent = 'Digite o nome da unidade primeiro.'; $('luNome').focus(); return; }
                baixar(cv, nomeArquivo($('luNome').value, 'unidade'));
            }
        };
        desenhar();
    }

    return { render: render, _iniciais: iniciais, _contraste: contraste };
})();