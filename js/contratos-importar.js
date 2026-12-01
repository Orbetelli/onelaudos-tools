// ============================================================
// CONTRATOS — importação de planilhas (.xlsx, .xls, .csv)
//   1. tipo (clientes e unidades | contratos e preços) + planilha modelo
//   2. arquivo → colunas reconhecidas sozinhas (dá para ajustar)
//   3. prévia conferida (CNPJ, UF, datas, valores, repetidos)
//   4. envio em blocos de 500 linhas, com barra de progresso
// Aguenta dezenas de milhares de linhas: a conferência roda no navegador e o
// banco recebe em blocos.
// ============================================================
var CtImportar = (function () {
    var U = CtUtil, BLOCO = 500, MAX_LINHAS = 50000;

    var UFS = { acre: 'AC', alagoas: 'AL', amapa: 'AP', amazonas: 'AM', bahia: 'BA', ceara: 'CE', 'distrito federal': 'DF', 'espirito santo': 'ES',
        goias: 'GO', maranhao: 'MA', 'mato grosso': 'MT', 'mato grosso do sul': 'MS', 'minas gerais': 'MG', para: 'PA', paraiba: 'PB', parana: 'PR',
        pernambuco: 'PE', piaui: 'PI', 'rio de janeiro': 'RJ', 'rio grande do norte': 'RN', 'rio grande do sul': 'RS', rondonia: 'RO', roraima: 'RR',
        'santa catarina': 'SC', 'sao paulo': 'SP', sergipe: 'SE', tocantins: 'TO' };

    // Modalidades: nome na planilha → código
    var MODAL = { RX: ['rx', 'raio x', 'raiox', 'raio-x', 'radiografia', 'cr', 'dr', 'radiologia'], TC: ['tc', 'tomografia', 'ct', 'tomo'],
        RM: ['rm', 'ressonancia', 'ressonancia magnetica', 'mr', 'mri'], US: ['us', 'usg', 'ultrassom', 'ultrassonografia', 'ultra som', 'ecografia'],
        MG: ['mg', 'mamografia', 'mamo'], DO: ['do', 'densitometria', 'dmo', 'densitometria ossea'], ECG: ['ecg', 'eletrocardiograma'],
        EEG: ['eeg', 'eletroencefalograma'] };

    var TIPOS = {
        clientes: {
            titulo: 'Clientes e unidades', desc: 'Uma linha por unidade. Clientes repetidos em várias linhas viram um cliente só, com todas as unidades.',
            campos: [
                { k: 'cliente_nome', rot: 'Cliente (nome)', alias: ['cliente', 'nome do cliente', 'nome cliente', 'empresa', 'grupo', 'rede', 'nome fantasia', 'cliente nome'] },
                { k: 'cliente_cnpj', rot: 'CNPJ do cliente', alias: ['cnpj cliente', 'cnpj do cliente', 'cnpj empresa', 'cnpj matriz', 'cnpj grupo'] },
                { k: 'razao_social', rot: 'Razão social', alias: ['razao social', 'razao'] },
                { k: 'unidade_nome', rot: 'Unidade (nome)', alias: ['unidade', 'nome da unidade', 'nome unidade', 'filial', 'clinica', 'local', 'estabelecimento', 'unidade nome'] },
                { k: 'unidade_cnpj', rot: 'CNPJ da unidade', alias: ['cnpj unidade', 'cnpj da unidade', 'cnpj filial', 'cnpj do local'] },
                { k: 'cep', rot: 'CEP', alias: ['cep', 'codigo postal', 'cep da unidade', 'cep unidade'] },
                { k: 'endereco', rot: 'Endereço', alias: ['endereco', 'logradouro', 'endereco completo', 'rua'] },
                { k: 'cidade', rot: 'Cidade', alias: ['cidade', 'municipio'] },
                { k: 'uf', rot: 'UF', alias: ['uf', 'estado'] },
                { k: 'contato_nome', rot: 'Contato', alias: ['contato', 'responsavel', 'nome contato', 'nome do contato', 'contato nome'] },
                { k: 'contato_fone', rot: 'Telefone', alias: ['telefone', 'fone', 'celular', 'whatsapp', 'tel', 'telefone contato'] },
                { k: 'contato_email', rot: 'E-mail', alias: ['email', 'e-mail', 'e mail', 'email contato'] },
                { k: 'obs', rot: 'Observações', alias: ['observacao', 'observacoes', 'obs'] }
            ],
            exemplo: [
                ['Cliente', 'CNPJ do cliente', 'Razão social', 'Unidade', 'CNPJ da unidade', 'CEP', 'Endereço', 'Cidade', 'UF', 'Contato', 'Telefone', 'E-mail'],
                ['Rede Exemplo', '11.222.333/0001-81', 'Rede Exemplo Diagnósticos Ltda.', 'Matriz', '', '01310-100', 'Av. Paulista, 1000', 'São Paulo', 'SP', 'Carlos (T.I.)', '(11) 99999-0000', 'ti@exemplo.com.br'],
                ['Rede Exemplo', '11.222.333/0001-81', '', 'Filial ABC', '', '09015-010', 'Rua das Flores, 50', 'Santo André', 'SP', '', '', '']
            ]
        },
        contratos: {
            titulo: 'Contratos e preços', desc: 'Uma linha por contrato. Colunas com o nome da modalidade (RX, TC, RM, US, MG…) viram o preço por exame. Os contratos entram como "aguardando aprovação".',
            campos: [
                { k: 'cliente_nome', rot: 'Cliente (nome)', alias: ['cliente', 'nome do cliente', 'nome cliente', 'empresa', 'grupo', 'rede', 'nome fantasia'] },
                { k: 'cliente_cnpj', rot: 'CNPJ do cliente', alias: ['cnpj', 'cnpj cliente', 'cnpj do cliente', 'cnpj empresa'] },
                { k: 'numero', rot: 'Nº do contrato', alias: ['numero', 'n', 'no', 'n contrato', 'numero do contrato', 'numero contrato', 'contrato', 'codigo', 'cod contrato'] },
                { k: 'inicio', rot: 'Início', alias: ['inicio', 'data inicio', 'data de inicio', 'inicio vigencia', 'vigencia inicio', 'assinatura', 'data assinatura', 'inicio do contrato'] },
                { k: 'fim', rot: 'Fim', alias: ['fim', 'termino', 'data fim', 'data de termino', 'fim vigencia', 'vigencia fim', 'validade', 'vencimento do contrato', 'fim do contrato'] },
                { k: 'minimo_mensal', rot: 'Mínimo mensal', alias: ['minimo', 'minimo mensal', 'valor minimo', 'minimo garantido', 'franquia', 'valor mensal', 'mensalidade', 'faturamento minimo'] },
                { k: 'dia_vencimento', rot: 'Dia de vencimento', alias: ['dia vencimento', 'dia de vencimento', 'vencimento', 'dia pagamento', 'dia do pagamento'] },
                { k: 'reajuste', rot: 'Reajuste', alias: ['reajuste', 'indice', 'indice reajuste', 'indice de reajuste'] },
                { k: 'forma_pagamento', rot: 'Forma de pagamento', alias: ['forma pagamento', 'forma de pagamento', 'pagamento', 'meio de pagamento'] },
                { k: 'produtos', rot: 'Produtos (Router, Worklist, Integração)', alias: ['produtos', 'produto', 'produtos contratados', 'servicos', 'servicos contratados', 'solucao'] },
                { k: 'integracao_sistema', rot: 'Sistema integrado', alias: ['sistema integrado', 'sistema de integracao', 'sistema integracao', 'integrado com', 'integracao com', 'his', 'ris', 'his ris', 'sistema'] },
                { k: 'unidades', rot: 'Unidades (separadas por ;)', alias: ['unidades', 'unidade', 'filiais', 'locais', 'unidades atendidas'] },
                { k: 'obs', rot: 'Observações', alias: ['observacao', 'observacoes', 'obs'] }
            ],
            exemplo: [
                ['Cliente', 'CNPJ', 'Nº do contrato', 'Início', 'Fim', 'Mínimo mensal', 'Dia de vencimento', 'Reajuste', 'Forma de pagamento', 'Produtos', 'Sistema integrado', 'RX', 'TC', 'RM', 'US', 'MG', 'Unidades'],
                ['Rede Exemplo', '11.222.333/0001-81', 'CT-2026-100', '01/01/2026', '31/12/2026', '5.000,00', '10', 'IPCA', 'Boleto', 'Router + Worklist com integração', 'Tasy', '8,50', '45,00', '62,00', '18,00', '14,00', 'Matriz; Filial ABC'],
                ['Clínica Exemplo 2', '', 'CT-2026-101', '01/02/2026', '31/01/2027', '2.500,00', '5', 'IGP-M', 'PIX', 'Router', '', '9,00', '', '', '19,00', '', 'Matriz']
            ]
        }
    };

    function norm(h) {
        return U.chave(h).replace(/\(.*?\)/g, ' ').replace(/[º°ª#.:_\/\-]/g, ' ').replace(/\b(r\$|rs)\b/g, ' ').replace(/\s+/g, ' ').trim();
    }
    // Coluna é de preço? "RX", "Valor RX", "Preço Tomografia (R$)", "TC - valor"
    function modalidadeDe(h) {
        var n = norm(h).replace(/\b(preco|valor|vl|vlr|laudo|por exame|exame)\b/g, ' ').replace(/\s+/g, ' ').trim();
        if (!n) return null;
        for (var cod in MODAL) if (MODAL[cod].indexOf(n) >= 0) return cod;
        return null;
    }

    function autoMapear(tipo, cab) {
        var campos = TIPOS[tipo].campos, mapa = {}, usados = {};
        var normCab = cab.map(norm);
        campos.forEach(function (c) {
            for (var i = 0; i < normCab.length; i++) {
                if (usados[i]) continue;
                if (c.alias.indexOf(normCab[i]) >= 0 || norm(c.rot) === normCab[i]) { mapa[c.k] = i; usados[i] = true; break; }
            }
        });
        // "CNPJ" sozinho: do cliente quando não há outra coluna de CNPJ do cliente
        if (tipo === 'clientes') {
            var iCnpj = normCab.indexOf('cnpj');
            if (iCnpj >= 0 && !usados[iCnpj]) {
                if (mapa.cliente_cnpj === undefined) mapa.cliente_cnpj = iCnpj; else if (mapa.unidade_cnpj === undefined) mapa.unidade_cnpj = iCnpj;
                usados[iCnpj] = true;
            }
        }
        var precos = {};
        if (tipo === 'contratos') cab.forEach(function (h, i) { if (!usados[i]) { var m = modalidadeDe(h); if (m && !Object.values(precos).some(function (x) { return x === m; })) precos[i] = m; } });
        return { campos: mapa, precos: precos };
    }

    function ler(arquivo) {
        return new Promise(function (ok, falha) {
            if (typeof XLSX === 'undefined') return falha(new Error('A biblioteca de Excel não carregou. Atualize a página (Ctrl+Shift+R) ou salve a planilha como CSV.'));
            var r = new FileReader();
            r.onload = function () {
                try {
                    var csv = /\.csv$/i.test(arquivo.name);
                    var wb = csv ? XLSX.read(new TextDecoder('utf-8').decode(new Uint8Array(r.result)), { type: 'string', raw: true })
                                 : XLSX.read(r.result, { type: 'array', cellDates: true });
                    ok(wb);
                } catch (e) { falha(new Error('Não consegui ler o arquivo: ' + e.message)); }
            };
            r.onerror = function () { falha(new Error('Não foi possível abrir o arquivo.')); };
            r.readAsArrayBuffer(arquivo);
        });
    }

    function linhasDaAba(wb, nomeAba) {
        var ws = wb.Sheets[nomeAba];
        var rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '', blankrows: false });
        // cabeçalho = primeira linha com pelo menos 2 células preenchidas
        var iCab = rows.findIndex(function (r) { return r.filter(function (c) { return String(c).trim() !== ''; }).length >= 2; });
        if (iCab < 0) return { cab: [], dados: [], iCab: 0 };
        var cab = rows[iCab].map(function (c, i) { return String(c).trim() || ('Coluna ' + (i + 1)); });
        var dados = [];
        for (var i = iCab + 1; i < rows.length; i++) {
            var r = rows[i]; if (!r.some(function (c) { return String(c).trim() !== ''; })) continue;
            dados.push({ n: i + 1, v: r });
        }
        return { cab: cab, dados: dados };
    }

    function celula(v) { if (v instanceof Date) return v; return v === null || v === undefined ? '' : String(v).trim(); }

    // Converte e confere uma linha. Devolve { obj, erros[], avisos[] }
    function conferir(tipo, map, linha) {
        var v = linha.v, o = { linha: linha.n }, erros = [], g = function (k) { return map.campos[k] === undefined ? '' : celula(v[map.campos[k]]); };
        TIPOS[tipo].campos.forEach(function (c) {
            if (c.k === 'unidades') return;
            var x = g(c.k);
            if (x instanceof Date && c.k !== 'inicio' && c.k !== 'fim') x = x.toLocaleDateString('pt-BR');
            o[c.k] = x === '' ? null : x;
        });
        if (!o.cliente_nome && !o.cliente_cnpj) erros.push('sem cliente (nome ou CNPJ)');
        ['cliente_cnpj', 'unidade_cnpj'].forEach(function (k) {
            if (o[k] === undefined || o[k] === null) return;
            if (!U.cnpjValido(o[k])) erros.push('CNPJ inválido (' + o[k] + ')'); else o[k] = U.cnpjNormal(o[k]);
        });
        if (o.uf) {
            var uf = String(o.uf).trim(), up = uf.toUpperCase();
            if (/^[A-Z]{2}$/.test(up)) o.uf = up; else if (UFS[U.chave(uf)]) o.uf = UFS[U.chave(uf)]; else erros.push('UF inválida (' + uf + ')');
        }
        if (o.contato_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.contato_email)) erros.push('e-mail inválido (' + o.contato_email + ')');
        if (o.cep) { var cep = U.soDigitos(o.cep); if (cep.length === 7) cep = '0' + cep; if (cep.length !== 8) erros.push('CEP inválido (' + o.cep + ')'); else o.cep = cep; }
        if (tipo === 'contratos') {
            ['inicio', 'fim'].forEach(function (k) {
                if (o[k] === null) return; var d = U.data(o[k]);
                if (d === 'erro') erros.push((k === 'inicio' ? 'início' : 'fim') + ' inválido (' + o[k] + ')'); else o[k] = d;
            });
            if (o.inicio && o.fim && o.fim < o.inicio) erros.push('fim antes do início');
            if (o.minimo_mensal !== null) { var mm = U.valor(o.minimo_mensal); if (Number.isNaN(mm)) erros.push('mínimo mensal inválido (' + o.minimo_mensal + ')'); else o.minimo_mensal = mm; }
            if (o.dia_vencimento !== null) { var dv = Number(U.soDigitos(o.dia_vencimento)); if (!dv || dv > 31) erros.push('dia de vencimento inválido (' + o.dia_vencimento + ')'); else o.dia_vencimento = dv; }
            o.precos = {};
            Object.keys(map.precos).forEach(function (i) {
                var raw = celula(v[i]); if (raw === '') return;
                var val = U.valor(raw); if (Number.isNaN(val) || val === null || val < 0) erros.push('preço ' + map.precos[i] + ' inválido (' + raw + ')'); else o.precos[map.precos[i]] = val;
            });
            if (o.produtos && /integra/.test(U.chave(o.produtos)) && !o.integracao_sistema) erros.push('Worklist com integração sem o sistema integrado');
            o.unidades = map.campos.unidades === undefined ? [] : String(celula(v[map.campos.unidades])).split(/[;|\n]+/).map(function (s) { return s.trim(); }).filter(Boolean);
        }
        return { obj: o, erros: erros };
    }

    function baixarModelo(tipo) {
        var t = TIPOS[tipo], ws = XLSX.utils.aoa_to_sheet(t.exemplo), wb = XLSX.utils.book_new();
        ws['!cols'] = t.exemplo[0].map(function (h) { return { wch: Math.max(12, h.length + 4) }; });
        XLSX.utils.book_append_sheet(wb, ws, tipo === 'clientes' ? 'Unidades' : 'Contratos');
        XLSX.writeFile(wb, 'modelo-' + (tipo === 'clientes' ? 'clientes-unidades' : 'contratos') + '.xlsx');
    }

    // ---------- Tela ----------
    var estado = null;

    function tela(corpo, painel) {
        var esc = Docs.esc.bind(Docs);
        estado = { tipo: estado ? estado.tipo : 'clientes' };
        corpo.innerHTML =
            '<div class="ct-imp">' +
            '<section class="ct-card"><h3>1. O que você vai importar?</h3><div class="ct-imp-tipos">' +
              Object.keys(TIPOS).map(function (k) {
                  return '<label class="ct-imp-tipo"><input type="radio" name="impTipo" value="' + k + '"' + (estado.tipo === k ? ' checked' : '') + '>' +
                         '<b>' + TIPOS[k].titulo + '</b><span>' + TIPOS[k].desc + '</span></label>';
              }).join('') + '</div>' +
              '<p class="tag">Dica: importe primeiro <b>clientes e unidades</b>, depois os <b>contratos</b>. Linhas de um cliente que já existe atualizam o cadastro (pelo CNPJ ou pelo nome); nada é apagado.</p>' +
              '<button type="button" class="sec" id="impModelo">⬇ Baixar planilha modelo</button></section>' +
            '<section class="ct-card"><h3>2. Planilha</h3>' +
              '<label class="ct-imp-drop" id="impDrop"><input type="file" id="impArquivo" accept=".xlsx,.xls,.csv" hidden>' +
              '<b>Clique para escolher</b> ou arraste o arquivo aqui<span class="tag">.xlsx, .xls ou .csv · até ' + MAX_LINHAS.toLocaleString('pt-BR') + ' linhas</span></label>' +
              '<div id="impAba"></div></section>' +
            '<div id="impPasso3"></div>' +
            '</div>';
        corpo.querySelectorAll('input[name=impTipo]').forEach(function (r) {
            r.onchange = function () { estado.tipo = r.value; if (estado.wb) prepararAba(corpo, painel); };
        });
        corpo.querySelector('#impModelo').onclick = function () { baixarModelo(estado.tipo); };
        var inp = corpo.querySelector('#impArquivo'), drop = corpo.querySelector('#impDrop');
        var abrir = function (f) {
            if (!f) return;
            drop.querySelector('b').textContent = 'Lendo ' + f.name + '...';
            ler(f).then(function (wb) {
                estado.wb = wb; estado.arquivo = f.name; estado.aba = wb.SheetNames[0];
                drop.querySelector('b').textContent = '📄 ' + f.name + ' (clique para trocar)';
                prepararAba(corpo, painel);
            }).catch(function (e) { drop.querySelector('b').textContent = 'Clique para escolher'; painel.erro(e); });
        };
        inp.onchange = function () { abrir(inp.files[0]); inp.value = ''; };
        drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('ct-imp-sobre'); });
        drop.addEventListener('dragleave', function () { drop.classList.remove('ct-imp-sobre'); });
        drop.addEventListener('drop', function (e) { e.preventDefault(); drop.classList.remove('ct-imp-sobre'); abrir(e.dataTransfer.files[0]); });
    }

    function prepararAba(corpo, painel) {
        var esc = Docs.esc.bind(Docs), wb = estado.wb;
        var boxAba = corpo.querySelector('#impAba');
        boxAba.innerHTML = wb.SheetNames.length > 1 ? '<label>Aba da planilha <select id="impAbaSel">' + wb.SheetNames.map(function (n) {
            return '<option' + (n === estado.aba ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select></label>' : '';
        var sel = boxAba.querySelector('#impAbaSel');
        if (sel) sel.onchange = function () { estado.aba = sel.value; prepararAba(corpo, painel); };
        var l = linhasDaAba(wb, estado.aba);
        estado.cab = l.cab; estado.dados = l.dados;
        if (!l.dados.length) { corpo.querySelector('#impPasso3').innerHTML = '<section class="ct-card"><p class="vazio">Não encontrei linhas com dados nesta aba.</p></section>'; return; }
        if (l.dados.length > MAX_LINHAS) { corpo.querySelector('#impPasso3').innerHTML = '<section class="ct-card"><p class="vazio">A aba tem ' + l.dados.length.toLocaleString('pt-BR') + ' linhas. Divida em arquivos de até ' + MAX_LINHAS.toLocaleString('pt-BR') + '.</p></section>'; return; }
        estado.map = autoMapear(estado.tipo, l.cab);
        desenharMapa(corpo, painel);
    }

    function desenharMapa(corpo, painel) {
        var esc = Docs.esc.bind(Docs), t = TIPOS[estado.tipo], cab = estado.cab, map = estado.map;
        var opcoes = function (atual) {
            return '<option value="">— não importar —</option>' + cab.map(function (h, i) { return '<option value="' + i + '"' + (atual === i ? ' selected' : '') + '>' + esc(h) + '</option>'; }).join('');
        };
        var usadas = function () { var s = {}; Object.values(map.campos).forEach(function (i) { s[i] = 1; }); Object.keys(map.precos).forEach(function (i) { s[i] = 1; }); return s; };
        var sobra = cab.map(function (h, i) { return i; }).filter(function (i) { return !usadas()[i]; });
        var box = corpo.querySelector('#impPasso3');
        box.innerHTML =
            '<section class="ct-card"><h3>3. Colunas <span class="tag">' + estado.dados.length.toLocaleString('pt-BR') + ' linhas em "' + esc(estado.aba) + '"</span></h3>' +
            '<p class="tag">Já liguei as colunas que reconheci. Confira e ajuste se precisar.</p>' +
            '<div class="ct-imp-mapa">' + t.campos.map(function (c) {
                return '<label><span>' + c.rot + '</span><select data-campo="' + c.k + '">' + opcoes(map.campos[c.k]) + '</select></label>';
            }).join('') + '</div>' +
            (estado.tipo === 'contratos' ?
                '<h4>Preços por exame</h4>' +
                (Object.keys(map.precos).length ? '<p class="tag">Colunas de preço reconhecidas: ' + Object.keys(map.precos).map(function (i) { return '<b>' + esc(cab[i]) + '</b> → ' + map.precos[i]; }).join(', ') + '</p>'
                    : '<p class="tag">Nenhuma coluna de preço reconhecida. Marque abaixo quais colunas são preços.</p>') +
                (sobra.length ? '<div class="ct-imp-sobra"><span class="tag">Outras colunas (marque as que são preço por exame):</span>' + sobra.map(function (i) {
                    return '<label class="pw-check"><input type="checkbox" data-preco="' + i + '"> ' + esc(cab[i]) + '</label>';
                }).join('') + '</div>' : '') +
                (Object.keys(map.precos).length ? '<div class="ct-imp-sobra">' + Object.keys(map.precos).map(function (i) {
                    return '<label class="pw-check"><input type="checkbox" data-preco="' + i + '" checked> ' + esc(cab[i]) + ' → <input type="text" class="ct-imp-mod" data-mod="' + i + '" value="' + esc(map.precos[i]) + '"></label>';
                }).join('') + '</div>' : '')
            : (sobra.length ? '<p class="tag">Colunas que não serão importadas: ' + sobra.map(function (i) { return esc(cab[i]); }).join(', ') + '</p>' : '')) +
            '<button type="button" id="impConferir">Conferir planilha →</button></section><div id="impPrevia"></div>';
        box.querySelectorAll('[data-campo]').forEach(function (s) {
            s.onchange = function () {
                if (s.value === '') delete map.campos[s.dataset.campo]; else { var i = Number(s.value); delete map.precos[i]; map.campos[s.dataset.campo] = i; }
                desenharMapa(corpo, painel);
            };
        });
        box.querySelectorAll('[data-preco]').forEach(function (cb) {
            cb.onchange = function () {
                var i = Number(cb.dataset.preco);
                if (cb.checked) map.precos[i] = modalidadeDe(cab[i]) || String(cab[i]).toUpperCase().slice(0, 40); else delete map.precos[i];
                desenharMapa(corpo, painel);
            };
        });
        box.querySelectorAll('[data-mod]').forEach(function (inp) {
            inp.onchange = function () { var v = inp.value.trim().toUpperCase(); if (v) map.precos[Number(inp.dataset.mod)] = v.slice(0, 40); };
        });
        box.querySelector('#impConferir').onclick = function () { previa(corpo, painel); };
    }

    function previa(corpo, painel) {
        var esc = Docs.esc.bind(Docs), tipo = estado.tipo, map = estado.map, box = corpo.querySelector('#impPrevia');
        if (map.campos.cliente_nome === undefined && map.campos.cliente_cnpj === undefined) { box.innerHTML = '<section class="ct-card"><p class="ct-recusa">Ligue pelo menos a coluna do <b>cliente</b> (nome ou CNPJ).</p></section>'; return; }
        if (tipo === 'contratos' && !Object.keys(map.precos).length && map.campos.minimo_mensal === undefined) { box.innerHTML = '<section class="ct-card"><p class="ct-recusa">Nenhuma coluna de preço nem de mínimo mensal. Marque as colunas de preço acima.</p></section>'; return; }
        var ok = [], ruins = [], vistos = {}, repetidos = 0;
        estado.dados.forEach(function (l) {
            var r = conferir(tipo, map, l);
            if (!r.erros.length) {
                var ch = tipo === 'clientes' ? (r.obj.cliente_cnpj || U.chave(r.obj.cliente_nome)) + '|' + U.chave(r.obj.unidade_nome) : (r.obj.numero ? U.chave(r.obj.numero) : null);
                if (ch && vistos[ch]) {
                    if (tipo === 'contratos') r.erros.push('nº ' + r.obj.numero + ' repetido (já está na linha ' + vistos[ch] + ')'); else repetidos++;
                } else if (ch) vistos[ch] = l.n;
            }
            if (r.erros.length) ruins.push({ n: l.n, erros: r.erros }); else ok.push(r.obj);
        });
        estado.ok = ok;
        var clientesDistintos = {};
        ok.forEach(function (o) { clientesDistintos[o.cliente_cnpj || U.chave(o.cliente_nome)] = 1; });
        var colunas = tipo === 'clientes'
            ? [['cliente_nome', 'Cliente'], ['cliente_cnpj', 'CNPJ'], ['unidade_nome', 'Unidade'], ['cidade', 'Cidade'], ['uf', 'UF'], ['contato_fone', 'Telefone']]
            : [['cliente_nome', 'Cliente'], ['numero', 'Nº'], ['inicio', 'Início'], ['fim', 'Fim'], ['minimo_mensal', 'Mínimo'], ['produtos', 'Produtos'], ['precos', 'Preços'], ['unidades', 'Unidades']];
        var fmt = function (k, v) {
            if (v === null || v === undefined || v === '') return '—';
            if (k === 'cliente_cnpj') return U.cnpjFmt(v);
            if (k === 'inicio' || k === 'fim') return U.dataFmt(v);
            if (k === 'minimo_mensal') return U.dinheiro(v);
            if (k === 'precos') return Object.keys(v).map(function (m) { return m + ' ' + U.dinheiro(v[m]); }).join(' · ') || '—';
            if (k === 'unidades') return v.join('; ') || '—';
            return String(v);
        };
        box.innerHTML =
            '<section class="ct-card"><h3>4. Prévia</h3>' +
            '<div class="ct-imp-resumo">' +
              '<div class="ct-ok"><b>' + ok.length.toLocaleString('pt-BR') + '</b> linhas prontas</div>' +
              '<div class="' + (ruins.length ? 'ct-ruim' : '') + '"><b>' + ruins.length.toLocaleString('pt-BR') + '</b> com erro</div>' +
              '<div><b>' + Object.keys(clientesDistintos).length.toLocaleString('pt-BR') + '</b> clientes</div>' +
              (repetidos ? '<div><b>' + repetidos + '</b> unidades repetidas na planilha (a última vale)</div>' : '') +
            '</div>' +
            (ruins.length ? '<details class="ct-imp-erros"' + (ruins.length <= 20 ? ' open' : '') + '><summary>Ver linhas com erro (não serão importadas)</summary><ul>' +
                ruins.slice(0, 200).map(function (r) { return '<li><b>Linha ' + r.n + ':</b> ' + esc(r.erros.join('; ')) + '</li>'; }).join('') +
                (ruins.length > 200 ? '<li>… e mais ' + (ruins.length - 200) + '</li>' : '') + '</ul>' +
                '<button type="button" class="sec" id="impBaixarErros">⬇ Baixar planilha com os erros</button></details>' : '') +
            (ok.length ? '<p class="tag">Primeiras linhas, já convertidas:</p><div class="ct-tabela-wrap"><table class="ct-tabela ct-imp-tab"><thead><tr><th>Linha</th>' +
                colunas.map(function (c) { return '<th>' + c[1] + '</th>'; }).join('') + '</tr></thead><tbody>' +
                ok.slice(0, 15).map(function (o) { return '<tr><td>' + o.linha + '</td>' + colunas.map(function (c) { return '<td>' + esc(fmt(c[0], o[c[0]])) + '</td>'; }).join('') + '</tr>'; }).join('') +
                '</tbody></table></div>' : '') +
            (ok.length ? '<div class="ct-acoes-form"><button type="button" id="impEnviar">Importar ' + ok.length.toLocaleString('pt-BR') + ' linha' + (ok.length > 1 ? 's' : '') + '</button></div>' : '') +
            '<div id="impProgresso"></div></section>';
        var be = box.querySelector('#impBaixarErros');
        if (be) be.onclick = function () {
            var porLinha = {}; ruins.forEach(function (r) { porLinha[r.n] = r.erros.join('; '); });
            var aoa = [['Erro'].concat(estado.cab)].concat(estado.dados.filter(function (l) { return porLinha[l.n]; }).map(function (l) { return [porLinha[l.n]].concat(l.v); }));
            var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'Erros');
            XLSX.writeFile(wb, 'linhas-com-erro.xlsx');
        };
        var bt = box.querySelector('#impEnviar');
        if (bt) bt.onclick = function () { enviar(corpo, painel, bt); };
        box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    async function enviar(corpo, painel, bt) {
        var esc = Docs.esc.bind(Docs), tipo = estado.tipo, linhas = estado.ok, prog = corpo.querySelector('#impProgresso');
        bt.disabled = true;
        var total = { erros: [], ids: [] }, feitos = 0;
        var soma = function (r) { Object.keys(r).forEach(function (k) { if (typeof r[k] === 'number') total[k] = (total[k] || 0) + r[k]; }); total.erros = total.erros.concat(r.erros || []); total.ids = total.ids.concat(r.ids || []); };
        var barra = function () {
            var pct = Math.round(feitos / linhas.length * 100);
            prog.innerHTML = '<div class="progress"><div style="width:' + pct + '%"></div></div><p class="tag">Enviando… ' + feitos.toLocaleString('pt-BR') + ' de ' + linhas.length.toLocaleString('pt-BR') + ' (' + pct + '%)</p>';
        };
        barra();
        try {
            for (var i = 0; i < linhas.length; i += BLOCO) {
                var bloco = linhas.slice(i, i + BLOCO).map(function (o) {
                    var c = Object.assign({}, o);
                    if (c.minimo_mensal !== null && c.minimo_mensal !== undefined) c.minimo_mensal = String(c.minimo_mensal);
                    if (c.precos) Object.keys(c.precos).forEach(function (m) { c.precos[m] = String(c.precos[m]); });
                    return c;
                });
                var r = tipo === 'clientes' ? await ContratosDados.importarClientes(bloco) : await ContratosDados.importarContratos(bloco);
                soma(r); feitos += bloco.length; barra();
            }
        } catch (e) {
            prog.innerHTML = '<p class="ct-recusa">Parou em ' + feitos.toLocaleString('pt-BR') + ' de ' + linhas.length.toLocaleString('pt-BR') + ' linhas: ' + esc(e.message) +
                '<br>O que já foi enviado ficou gravado. Pode importar a mesma planilha de novo: o que já existe é atualizado, não duplicado.</p>';
            bt.disabled = false; return;
        }
        var itens = tipo === 'clientes'
            ? [['clientes_novos', 'clientes novos'], ['clientes_atualizados', 'clientes atualizados'], ['unidades_novas', 'unidades novas'], ['unidades_atualizadas', 'unidades atualizadas']]
            : [['contratos_novos', 'contratos novos'], ['contratos_atualizados', 'contratos atualizados'], ['unidades_criadas', 'unidades criadas']];
        prog.innerHTML = '<div class="ct-imp-fim"><h4>✓ Importação concluída</h4><div class="ct-imp-resumo">' +
            itens.map(function (x) { return '<div><b>' + (total[x[0]] || 0).toLocaleString('pt-BR') + '</b> ' + x[1] + '</div>'; }).join('') +
            (total.erros.length ? '<div class="ct-ruim"><b>' + total.erros.length + '</b> recusadas pelo banco</div>' : '') + '</div>' +
            (total.erros.length ? '<ul class="ct-imp-erros">' + total.erros.slice(0, 100).map(function (e) { return '<li><b>Linha ' + esc(String(e.linha)) + ':</b> ' + esc(e.erro) + '</li>'; }).join('') + '</ul>' : '') +
            (tipo === 'contratos' && total.ids.length ? '<p>Os contratos entraram como <b>aguardando aprovação</b>.</p><button type="button" id="impVerAprov">Ir para Aprovações →</button>'
                : '<button type="button" id="impVerCli">Ver clientes →</button>') + '</div>';
        var a = prog.querySelector('#impVerAprov'); if (a) a.onclick = function () { painel.irPara('aprovacoes'); };
        var c = prog.querySelector('#impVerCli'); if (c) c.onclick = function () { painel.irPara('clientes'); };
        painel.atualizarContaAprov();
    }

    return { tela: tela, _conferir: conferir, _autoMapear: autoMapear, _modalidadeDe: modalidadeDe };
})();