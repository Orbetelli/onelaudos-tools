// ============================================================
// Quadro resumo do comercial (Excel) → dados do contrato
// Aceita o conteúdo colado do Excel (Ctrl+C / Ctrl+V) ou o arquivo .xlsx.
// Lê pelos rótulos ("RAZÃO SOCIAL", "CNPJ", "CONTATO TÉCNICO (T.I)"...), não pela
// posição das células, então funciona mesmo que o modelo ganhe ou perca linhas.
// LGPD: CPF do representante legal e da testemunha NÃO são lidos nem guardados.
// ============================================================
var QuadroResumo = (function () {
    'use strict';

    function chave(s) {
        return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
            .replace(/[º°ª]/g, '').replace(/\s+/g, ' ').trim();
    }
    function limpo(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }

    // ---------- Texto colado do Excel → grade (linhas × colunas) ----------
    // O Excel separa colunas por TAB e linhas por quebra; célula com quebra de linha vem entre aspas.
    function deTexto(txt) {
        var linhas = [], linha = [], cel = '', i = 0, aspas = false;
        txt = String(txt || '').replace(/\r\n?/g, '\n');
        while (i < txt.length) {
            var ch = txt[i];
            if (aspas) {
                if (ch === '"' && txt[i + 1] === '"') { cel += '"'; i += 2; continue; }
                if (ch === '"') { aspas = false; i++; continue; }
                cel += ch; i++; continue;
            }
            if (ch === '"' && cel === '') { aspas = true; i++; continue; }
            if (ch === '\t') { linha.push(cel); cel = ''; i++; continue; }
            if (ch === '\n') { linha.push(cel); linhas.push(linha); linha = []; cel = ''; i++; continue; }
            cel += ch; i++;
        }
        if (cel !== '' || linha.length) { linha.push(cel); linhas.push(linha); }
        return linhas;
    }

    // ---------- Arquivo .xlsx → grade (primeira aba que parecer um quadro resumo) ----------
    function deArquivo(file) {
        return file.arrayBuffer().then(function (buf) {
            if (typeof XLSX === 'undefined') throw new Error('O leitor de Excel não carregou. Atualize a página.');
            var wb = XLSX.read(buf, { type: 'array', cellDates: true });
            var melhor = null;
            wb.SheetNames.forEach(function (n) {
                var g = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, dateNF: 'dd/mm/yyyy', defval: '' });
                var t = chave(g.map(function (l) { return l.join(' '); }).join(' '));
                var pontos = ['razao social', 'cnpj', 'contato', 'quadro resumo', 'exames contratados'].filter(function (p) { return t.indexOf(p) >= 0; }).length;
                if (!melhor || pontos > melhor.pontos) melhor = { pontos: pontos, grade: g };
            });
            return melhor ? melhor.grade : [];
        });
    }

    // ---------- Grade → dados ----------
    var BLOCOS = [
        ['contratante', /^contratante$/], ['razao', /^razao social/], ['fantasia', /^nome fantasia/], ['cnpj', /^cnpj$/], ['endereco', /^endereco/],
        ['representante', /^representante legal/], ['testemunha', /^testemunha/],
        ['operacional', /^contato operacional/], ['financeiro', /^contato financeiro/], ['faturamento', /^contato faturamento/],
        ['ti', /^contato tecnico|^contato t\.?i/], ['medico', /^contato medico/],
        ['armazenamento', /^armazenamento/], ['liberacao', /^liberacao de laudos/], ['servico', /^tipo de servico/],
        ['exames', /^exames contratados/], ['rt', /^responsabilidade tecnica$/], ['mao', /^mao de obra/], ['equipamentos', /^equipamentos/],
        ['insumos', /^insumos/], ['obs', /^observacao/], ['link', /^link\b/], ['documentos', /^documentacoes|^documentos/]
    ];
    function blocoDe(c) {
        var k = chave(c);
        for (var i = 0; i < BLOCOS.length; i++) if (BLOCOS[i][1].test(k)) return BLOCOS[i][0];
        return null;
    }
    var ROTULO_CONTATO = { nome: 'nome', 'tel': 'fone', 'tel.': 'fone', telefone: 'fone', celular: 'fone', 'e-mail': 'email', email: 'email', cpf: 'cpf' };

    function modalidadeDe(desc) {
        var k = ' ' + chave(desc).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ') + ' ';
        var regras = [['MG', /\b(mamografia|mamo|mg)\b/], ['DO', /\b(densitometria|dmo)\b/], ['TC', /\b(tomografia|tomo|tc|ct)\b/],
                      ['RM', /\b(ressonancia|rm|mri)\b/], ['US', /\b(ultrassom|ultrassonografia|usg|us|ecografia|ultra som)\b/],
                      ['ECG', /\b(ecg|eletrocardiograma)\b/], ['EEG', /\b(eeg|eletroencefalograma)\b/],
                      ['RX', /\b(raio x|raiox|rx|radiografia|radiologia|cr|dr)\b/]];
        for (var i = 0; i < regras.length; i++) if (regras[i][1].test(k)) return regras[i][0];
        return null;
    }

    function ler(grade) {
        var q = { contatos: {}, precos: [], servico: [], extras: [], links: [], obs: [], _sel: {} };
        var bloco = null, colsExame = null, colsTabela = null;
        var ok = function (v) { return limpo(v) !== ''; };

        grade.forEach(function (linha) {
            linha = (linha || []).map(function (v) { return v instanceof Date ? v.toLocaleDateString('pt-BR') : String(v == null ? '' : v); });
            if (!linha.some(ok)) return;
            var cheias = []; linha.forEach(function (v, i) { if (ok(v)) cheias.push(i); });
            var depois = function (i) { for (var j = i + 1; j < linha.length; j++) if (ok(linha[j])) return limpo(linha[j]); return ''; };

            // Início do contrato: rótulo numa célula, data na de baixo (ou ao lado)
            linha.forEach(function (v, i) {
                if (/^inicio do contrato/.test(chave(v))) { q._inicioCol = i; var lado = depois(i); if (lado) q.inicio = lado; }
                else if (q._inicioCol === i && !q.inicio && /\d/.test(v)) q.inicio = limpo(v);
            });

            // Novo bloco? (o rótulo é a primeira célula preenchida da linha)
            var b = blocoDe(linha[cheias[0]]);
            if (b) { bloco = b; colsExame = null; colsTabela = null; }
            var resto = cheias.filter(function (i) { return !(b && i === cheias[0]); });

            switch (bloco) {
                case 'razao': if (b) q.razao_social = depois(cheias[0]); break;
                case 'fantasia': if (b) q.nome_fantasia = depois(cheias[0]); break;
                case 'cnpj': if (b) q.cnpj = depois(cheias[0]); break;
                case 'endereco':
                    resto.forEach(function (i) {
                        var k = chave(linha[i]);
                        if (/^logradouro/.test(k)) q.logradouro = depois(i);
                        else if (/^n[o.]|^numero|compl/.test(k)) q.numero = depois(i);
                        else if (/^cidade/.test(k)) q.cidade_uf = depois(i);
                        else if (/^cep/.test(k)) q.cep = depois(i);
                        else if (/^bairro/.test(k)) q.bairro = depois(i);
                    });
                    break;
                case 'representante': case 'testemunha': case 'operacional': case 'financeiro': case 'faturamento': case 'ti': case 'medico':
                    var c = q.contatos[bloco] = q.contatos[bloco] || {};
                    resto.forEach(function (i) {
                        var campo = ROTULO_CONTATO[chave(linha[i]).replace(/:$/, '')];
                        if (campo && campo !== 'cpf') { var val = depois(i); if (val && !ROTULO_CONTATO[chave(val)]) c[campo] = val; }
                    });
                    break;
                case 'armazenamento': case 'liberacao':
                    // Opções (PADRÃO / ACORDADO) em linhas diferentes; o "x" marca a escolhida.
                    // O detalhe fica numa célula mesclada que pode estar em qualquer linha do bloco.
                    var st = q._sel[bloco] = q._sel[bloco] || { opc: '', det: [] };
                    resto.forEach(function (i, n) {
                        var k = chave(linha[i]);
                        if (k === 'x') { var prox = resto[n + 1]; if (prox !== undefined && chave(linha[prox]) !== 'x') st.opc = limpo(linha[prox]); return; }
                        if (/^(padrao|acordado)$/.test(k)) return;
                        st.det.push(limpo(linha[i]));
                    });
                    break;
                case 'servico':
                    resto.forEach(function (i, n) {
                        if (chave(linha[i]) !== 'x') return;
                        var prox = resto[n + 1]; if (prox === undefined || chave(linha[prox]) === 'x') return;
                        q.servico.push(limpo(linha[prox]));
                    });
                    break;
                case 'exames':
                    if (b || !colsExame) {
                        var cx = {};
                        linha.forEach(function (v, i) {
                            var k = chave(v);
                            if (/^descri/.test(k)) cx.desc = i; else if (/rotina|^valor$|^valor \(?r\$/.test(k)) cx.valor = i;
                            else if (/urgen/.test(k)) cx.urg = i; else if (/^item/.test(k)) cx.item = i;
                        });
                        if (cx.desc !== undefined) { colsExame = cx; break; }
                    }
                    if (colsExame) {
                        var desc = limpo(linha[colsExame.desc]) || (colsExame.desc !== undefined ? '' : '');
                        // célula mesclada: a descrição pode estar na coluna seguinte à do cabeçalho
                        if (!desc) for (var j = colsExame.desc + 1; j < (colsExame.valor || linha.length); j++) if (ok(linha[j])) { desc = limpo(linha[j]); break; }
                        var val = colsExame.valor !== undefined ? limpo(linha[colsExame.valor]) : '';
                        var urg = colsExame.urg !== undefined ? limpo(linha[colsExame.urg]) : '';
                        if (desc || val) q.precos.push({ descricao: desc, modalidade: modalidadeDe(desc) || '', valor: val, valor_urgencia: urg });
                    }
                    break;
                case 'rt': case 'mao': case 'equipamentos': case 'insumos':
                    if (b) { colsTabela = linha.map(function (v) { return chave(v); }); break; }
                    var partes = resto.map(function (i) {
                        var cab = colsTabela && colsTabela[i] ? colsTabela[i] : '';
                        if (/^item/.test(cab) || (!cab && /^\d+$/.test(limpo(linha[i])))) return '';
                        if (/valor/.test(cab) && typeof CtUtil !== 'undefined') { var n = CtUtil.valor(linha[i]); return n !== null && !Number.isNaN(n) ? CtUtil.dinheiro(n) : limpo(linha[i]); }
                        return /quantidade/.test(cab) ? limpo(linha[i]) + ' un.' : limpo(linha[i]);
                    }).filter(Boolean);
                    // linha só com o número do item = vazia
                    if (partes.length) q.extras.push({ tipo: { rt: 'Responsabilidade técnica', mao: 'Mão de obra', equipamentos: 'Equipamentos', insumos: 'Insumos' }[bloco], texto: partes.join(' · ') });
                    break;
                case 'obs':
                    resto.forEach(function (i) { q.obs.push(limpo(linha[i])); });
                    break;
                case 'link':
                    var rot = resto.map(function (i) { return limpo(linha[i]); });
                    rot.forEach(function (t) {
                        if (/^https?:\/\//i.test(t)) { if (q.links.length && !q.links[q.links.length - 1].url) q.links[q.links.length - 1].url = t; else q.links.push({ nome: '', url: t }); }
                        else q.links.push({ nome: t, url: '' });
                    });
                    break;
            }
        });

        ['armazenamento', 'liberacao'].forEach(function (b) {
            var st = q._sel[b]; if (!st || !st.opc) return;
            var det = st.det.filter(function (t) { return chave(t) !== chave(st.opc); }).join(' ');
            q[b] = st.opc + (det ? ' (' + det + ')' : '');
        });
        delete q._sel;
        // Cidade / UF: "Belém – PA", "Belém/PA", "Belém - PA"
        if (q.cidade_uf) {
            var m = q.cidade_uf.match(/^(.*?)[\s]*[-–—\/][\s]*([A-Za-z]{2})$/);
            if (m) { q.cidade = m[1].trim(); q.uf = m[2].toUpperCase(); } else q.cidade = q.cidade_uf;
        }
        q.endereco = [q.logradouro, q.numero].filter(Boolean).join(', ') + (q.bairro ? ' - ' + q.bairro : '');
        q.inicio_iso = q.inicio && typeof CtUtil !== 'undefined' ? CtUtil.data(q.inicio) : null;
        if (q.inicio_iso === 'erro') q.inicio_iso = null;
        q.links = q.links.filter(function (l) { return l.url || l.nome; });
        // Armazenamento: "PADRÃO (detalhe)" → tipo + detalhe, para os campos do contrato
        if (q.armazenamento) {
            var ka = chave(q.armazenamento);
            q.armazenamento_tipo = /^padrao/.test(ka) ? 'padrao' : /^acordad/.test(ka) ? 'acordado' : '';
            var md = q.armazenamento.match(/\((.*)\)\s*$/); q.armazenamento_detalhe = md ? md[1].replace(/\.$/, '').trim() : '';
        }
        delete q._inicioCol;
        return q;
    }

    var NOMES_CONTATO = { operacional: 'Operacional', ti: 'T.I.', medico: 'Médico', financeiro: 'Financeiro', faturamento: 'Faturamento', representante: 'Representante legal' };

    // Texto que vai para as Observações do contrato (o time de Implantação vê no card do contrato)
    function textoObs(q) {
        var l = ['Quadro resumo'];
        if (q.servico.length) l.push('Serviço: ' + q.servico.join(' + '));
        if (q.armazenamento && !q.armazenamento_tipo) l.push('Armazenamento: ' + q.armazenamento);
        if (q.liberacao) l.push('Liberação de laudos: ' + q.liberacao);
        var cts = Object.keys(NOMES_CONTATO).filter(function (k) { var c = q.contatos[k]; return c && (c.nome || c.fone || c.email); });
        if (cts.length) {
            l.push('Contatos:');
            cts.forEach(function (k) { var c = q.contatos[k]; l.push('- ' + NOMES_CONTATO[k] + ': ' + [c.nome, c.fone, c.email].filter(Boolean).join(' · ')); });
        }
        q.extras.forEach(function (e) { l.push(e.tipo + ': ' + e.texto); });
        if (q.obs.length) l.push('Observação: ' + q.obs.join(' '));
        if (q.links.length) { l.push('Links:'); q.links.forEach(function (x) { l.push('- ' + [x.nome, x.url].filter(Boolean).join(': ')); }); }
        return l.length > 1 ? l.join('\n') : '';
    }

    // Prévia do que foi entendido
    function previaHtml(q) {
        var esc = Docs.esc.bind(Docs);
        var linha = function (rot, val) { return val ? '<div><span>' + rot + '</span><b>' + esc(val) + '</b></div>' : ''; };
        var cnpjOk = q.cnpj && typeof CtUtil !== 'undefined' ? CtUtil.cnpjValido(q.cnpj) : true;
        var contatos = Object.keys(NOMES_CONTATO).map(function (k) {
            var c = q.contatos[k]; if (!c || !(c.nome || c.fone || c.email)) return '';
            return '<li><b>' + NOMES_CONTATO[k] + ':</b> ' + esc([c.nome, c.fone, c.email].filter(Boolean).join(' · ')) + '</li>';
        }).join('');
        var precos = q.precos.filter(function (p) { return p.descricao || p.valor; });
        return '<div class="qr-previa">' +
            '<div class="ct-info-grid">' +
              linha('Nome fantasia', q.nome_fantasia) + linha('Razão social', q.razao_social) +
              linha('CNPJ', q.cnpj ? q.cnpj + (cnpjOk ? '' : ' (CNPJ inválido)') : '') +
              linha('Endereço', q.endereco) + linha('Cidade/UF', [q.cidade, q.uf].filter(Boolean).join(' / ')) +
              linha('Início do contrato', q.inicio) + linha('Serviço', q.servico.join(' + ')) +
              linha('Armazenamento', q.armazenamento) + linha('Liberação de laudos', q.liberacao) +
            '</div>' +
            (contatos ? '<h4>Contatos</h4><ul class="qr-lista">' + contatos + '</ul>' : '') +
            '<h4>Exames contratados</h4>' + (precos.length ? '<ul class="qr-lista">' + precos.map(function (p) {
                return '<li><b>' + esc(p.modalidade || '?') + '</b> ' + esc(p.descricao || '') + (p.valor ? ' · rotina R$ ' + esc(CtUtil.reaisCampo(p.valor)) : '') + (p.valor_urgencia ? ' · urgência R$ ' + esc(CtUtil.reaisCampo(p.valor_urgencia)) : '') +
                       (p.modalidade ? '' : ' <span class="tag">(escolha a modalidade no formulário)</span>') + '</li>';
            }).join('') + '</ul>' : '<p class="tag">O quadro não tem exames preenchidos. Os preços ficam para preencher no formulário.</p>') +
            (q.extras.length ? '<h4>Outros itens</h4><ul class="qr-lista">' + q.extras.map(function (e) { return '<li><b>' + esc(e.tipo) + ':</b> ' + esc(e.texto) + '</li>'; }).join('') + '</ul>' : '') +
            '<p class="tag">CPF do representante e da testemunha não são importados (LGPD).</p>' +
            '</div>';
    }

    return { deTexto: deTexto, deArquivo: deArquivo, ler: ler, textoObs: textoObs, previaHtml: previaHtml, _modalidadeDe: modalidadeDe };
})();