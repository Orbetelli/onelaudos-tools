// ========================================
// IMPLANTAÇÕES — checklist por unidade, em tempo real (aba "Implantação" do menu: js/implantacao-pagina.js)
// Precisa do supabase/08_implantacoes.sql e de login.
// ========================================
const Implantacoes = (function () {
    var CHECKLIST_PADRAO = ['Router instalado', 'Worklist configurado', 'SQL Server instalado', 'Cabeçalho e rodapé configurados',
                            'Usuários criados', 'Treinamento realizado', 'Primeiro exame recebido'];
    var STATUS = { planejada: 'Planejada', andamento: 'Em andamento', pausada: 'Pausada', concluida: 'Concluída' };
    var dados = { implantacoes: [], unidades: [], itens: [], comentarios: [] };
    var comComentarios = true;
    var modo = (function () { try { return localStorage.getItem('im-modo') || 'quadro'; } catch (e) { return 'quadro'; } })();   // 'quadro' | 'lista'
    var arrastando = null;   // false se o 14_acompanhamento_implantacao.sql ainda não foi rodado
    var ATALHOS = [
        ['pendencia', '⏳ Aguardando acesso remoto', 'Aguardando acesso remoto ao computador/servidor do cliente.'],
        ['pendencia', '⏳ Aguardando usuários', 'Aguardando o cliente enviar a lista de usuários.'],
        ['pendencia', '⏳ Aguardando o cliente', 'Aguardando retorno do cliente.'],
        ['pendencia', '⏳ Aguardando rede/equipamento', 'Aguardando ajuste de rede ou equipamento do cliente.'],
        ['pendencia', '⏳ Aguardando integração', 'Aguardando a equipe do sistema integrado (HIS/RIS).']
    ];
    var contratos = {};   // implantação → resumo do contrato que a originou (sem valores)
    var el = null, ctx = null, sel = null, filtro = 'abertas', canal = null, pendente = false, timer = null;
    var painel = false;   // no Quadro: detalhe aberto numa aba lateral, sem trocar para a Lista
    var esc = function (s) { return Docs.esc(s == null ? '' : s); };

    function cli() { return Auth.cliente(); }
    function erro(r) { if (!r.error) return null; return new Error(String(r.error.message || '').replace(/^.*?exception:\s*/i, '')); }

    async function carregar() {
        var r1 = await cli().from('implantacoes').select('*').order('criado_em', { ascending: false }).limit(500);
        if (r1.error) throw new Error(/does not exist|schema cache|relation/i.test(r1.error.message) ? 'Falta rodar o supabase/08_implantacoes.sql.' : r1.error.message);
        var r2 = await cli().from('implantacao_unidades').select('*').order('ordem', { ascending: true });
        var r3 = await cli().from('implantacao_itens').select('*').order('ordem', { ascending: true });
        var r4 = { data: [] };
        if (comComentarios) {
            r4 = await cli().from('implantacao_comentarios').select('*').order('id', { ascending: false }).limit(3000);
            if (r4.error) { comComentarios = false; r4 = { data: [] }; }
        }
        dados = { implantacoes: r1.data || [], unidades: r2.data || [], itens: r3.data || [], comentarios: r4.data || [] };
    }

    function rpc(nome, args) {
        return cli().rpc(nome, args).then(function (r) { var e = erro(r); if (e) throw e; return r.data; });
    }

    // Tempo real: qualquer mudança recarrega (são poucos dados). Se alguém está digitando, espera.
    function ligarCanal() {
        if (canal) return;
        var avisar = function () {
            clearTimeout(timer);
            timer = setTimeout(function () { carregar().then(function () { desenharSeLivre(); }); }, 150);
        };
        canal = cli().channel('implantacoes-ao-vivo')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'implantacoes' }, avisar)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'implantacao_unidades' }, avisar)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'implantacao_itens' }, avisar)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'implantacao_comentarios' }, avisar)
            .subscribe();
    }
    function desenharSeLivre() {
        var a = document.activeElement;
        if (el && a && el.contains(a) && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') && a.type !== 'checkbox' && a.value) { pendente = true; return; }
        desenhar();
    }

    // ---------- Cálculos ----------
    function unidadesDe(id) { return dados.unidades.filter(function (u) { return u.implantacao_id === id; }); }
    function itensDe(uid) { return dados.itens.filter(function (i) { return i.unidade_id === uid; }); }
    function progresso(itens) {
        var t = itens.length, f = itens.filter(function (i) { return i.feito; }).length;
        return { feitos: f, total: t, pct: t ? Math.round(f / t * 100) : 0 };
    }
    function progressoImpl(id) {
        var todos = [];
        unidadesDe(id).forEach(function (u) { todos = todos.concat(itensDe(u.id)); });
        return progresso(todos);
    }
    function comentariosDe(id) {   // mais novo primeiro
        return dados.comentarios.filter(function (c) { return c.implantacao_id === id; }).sort(function (a, b) { return b.id - a.id; });
    }
    // Pendência aberta: o último 'pendencia' sem um 'resolvido' depois
    function pendencia(id) {
        var l = comentariosDe(id);   // mais novo primeiro
        for (var k = 0; k < l.length; k++) { if (l[k].tipo === 'resolvido') return null; if (l[k].tipo === 'pendencia') return l[k]; }
        return null;
    }
    function haQuanto(iso) {
        var d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
        return d <= 0 ? 'desde hoje' : d === 1 ? 'há 1 dia' : 'há ' + d + ' dias';
    }
    function barra(p) { return '<div class="im-barra" role="progressbar" aria-valuenow="' + p.pct + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + p.pct + '%"></i></div>'; }
    function quando(iso) { return iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''; }

    // ---------- Tela ----------
    function desenhar() {
        if (!el) return;
        pendente = false;
        // guarda a rolagem do painel/detalhe para não "pular" a cada item marcado
        var rol = el.querySelector('.im-painel-corpo, .im-detalhe'), topo = rol ? rol.scrollTop : 0;
        if (modo === 'quadro') {
            if (painel && !dados.implantacoes.some(function (i) { return i.id === sel; })) painel = false;
            el.innerHTML = quadroHtml() + (painel ? painelHtml() : '');
            var pc = el.querySelector('.im-painel-corpo'); if (pc && topo) pc.scrollTop = topo;
            el.querySelectorAll('.im-kcard').forEach(function (c) { c.classList.toggle('aberto', painel && Number(c.dataset.id) === sel); });
            return;
        }
        var lista = dados.implantacoes.filter(function (i) {
            return filtro === 'todas' || (filtro === 'concluidas' ? i.status === 'concluida' : i.status !== 'concluida');
        });
        if (sel && !dados.implantacoes.some(function (i) { return i.id === sel; })) sel = null;
        if (!sel && lista.length) sel = lista[0].id;

        var cards = lista.length ? lista.map(function (i) {
            var p = progressoImpl(i.id), n = unidadesDe(i.id).length;
            return '<button type="button" class="im-card' + (i.id === sel ? ' ativo' : '') + '" data-im="abrir" data-id="' + i.id + '">' +
                '<span class="im-card-topo"><strong>' + esc(i.cliente) + '</strong><span class="im-st im-st-' + i.status + '">' + STATUS[i.status] + '</span></span>' +
                '<span class="tag">' + n + ' unidade' + (n !== 1 ? 's' : '') + ' · ' + p.feitos + '/' + p.total + ' itens · ' + (i.responsavel_nome ? esc(i.responsavel_nome) : '<b class="im-semresp">sem responsável</b>') + '</span>' +
                (pendencia(i.id) ? '<span class="im-card-pend im-kpend">' + esc(pendencia(i.id).texto) + '</span>' : '') +
                barra(p) + '</button>';
        }).join('') : '<p class="at-vazio">Nenhuma implantação ' + (filtro === 'concluidas' ? 'concluída.' : 'em aberto. Clique em "+ Nova implantação".') + '</p>';

        el.innerHTML =
            '<section class="im-lista" aria-label="Implantações">' +
              '<div class="im-lista-topo">' + abasModo('lista') + '<button type="button" data-im="nova">+ Nova</button></div>' +
              '<select data-im="filtro" aria-label="Filtro"><option value="abertas">Em aberto</option><option value="concluidas">Concluídas</option><option value="todas">Todas</option></select>' +
              '<div class="im-cards">' + cards + '</div>' +
            '</section>' +
            '<section class="im-detalhe" aria-label="Detalhe da implantação">' + detalhe() + '</section>';
        el.querySelector('[data-im=filtro]').value = filtro;
        var dt = el.querySelector('.im-detalhe'); if (dt && topo) dt.scrollTop = topo;
    }

    function detalhe() {
        var i = dados.implantacoes.find(function (x) { return x.id === sel; });
        if (!i) return '<div class="at-sem-chat"><strong>Nenhuma implantação selecionada</strong><span>Crie uma em "+ Nova implantação" ou escolha uma na lista.</span></div>';
        var p = progressoImpl(i.id), us = unidadesDe(i.id);
        var colegas = (ctx.colegas() || []);
        var grupo = /^https:\/\//.test(i.grupo_link || '') ? '<a class="btn sec" href="' + esc(i.grupo_link) + '" target="_blank" rel="noopener noreferrer">💬 Abrir grupo</a>' : '';
        return '<div class="im-cab">' +
                 '<div><h2>' + esc(i.cliente) + '</h2><span class="tag">Criada por ' + esc(i.criado_por || '—') + ' em ' + quando(i.criado_em) +
                   (i.concluida_em ? ' · concluída em ' + quando(i.concluida_em) : '') + '</span></div>' +
                 '<div class="im-cab-acoes">' +
                   '<button type="button" data-im="chamar" data-id="' + i.id + '">📞 Chamar cliente</button>' + grupo +
                   '<label class="at-oculto" for="imStatus">Status</label><select id="imStatus" data-im="status" data-id="' + i.id + '">' +
                     Object.keys(STATUS).map(function (k) { return '<option value="' + k + '"' + (k === i.status ? ' selected' : '') + '>' + STATUS[k] + '</option>'; }).join('') + '</select>' +
                   (!i.responsavel_id ? '<button type="button" class="im-pegar" data-im="pegar" data-id="' + i.id + '">🙋 Pegar implantação</button>' : '') +
                   '<label class="at-oculto" for="imResp">Responsável</label><select id="imResp" data-im="resp" data-id="' + i.id + '">' +
                     '<option value=""' + (!i.responsavel_id ? ' selected' : '') + '>Resp.: — ninguém —</option>' +
                     colegas.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === i.responsavel_id ? ' selected' : '') + '>Resp.: ' + esc(c.nome) + '</option>'; }).join('') +
                     (i.responsavel_id && !colegas.some(function (c) { return c.id === i.responsavel_id; }) ? '<option value="' + esc(i.responsavel_id) + '" selected>Resp.: ' + esc(i.responsavel_nome || '?') + '</option>' : '') +
                   '</select>' +
                   '<button type="button" class="sec" data-im="editar" data-id="' + i.id + '">Editar dados</button>' +
                 '</div>' +
               '</div>' +
               (pendencia(i.id) ? '<div class="im-pend"><b>⏳ Parada:</b> ' + esc(pendencia(i.id).texto) + ' <span class="tag">' + haQuanto(pendencia(i.id).criado_em) + ' · ' + esc(pendencia(i.id).autor_nome) + '</span>' +
                   '<button type="button" class="sec" data-im="resolver" data-id="' + i.id + '">✅ Resolver</button></div>' : '') +
               (i.status === 'planejada' ? '<div class="im-nova">🆕 Implantação nova. Quando começar, mude o status para <b>Em andamento</b> (o aviso do menu sai).</div>' : '') +
               '<div class="im-info">' +
                 (i.contato ? '<span>📞 ' + esc(i.contato) + '</span>' : '') +
                 (i.observacoes && !i.contrato_id ? '<span>📝 ' + esc(i.observacoes) + '</span>' : '') +
               '</div>' +
               (i.contrato_id ? contratoHtml(i) : '') +
               '<div class="im-geral"><strong>' + p.pct + '% concluído</strong><span class="tag">' + p.feitos + ' de ' + p.total + ' itens · ' + us.length + ' unidade' + (us.length !== 1 ? 's' : '') + '</span>' + barra(p) + '</div>' +
               acompanhamentoHtml(i) +
               '<div class="im-unidades">' + us.map(unidadeHtml).join('') + '</div>' +
               '<form class="im-add-unidade" data-im="add-unidade" data-id="' + i.id + '">' +
                 '<label class="at-oculto" for="imNovaUni">Nova unidade</label><input type="text" id="imNovaUni" placeholder="+ Adicionar unidade (ex.: Analytica Centro)">' +
                 '<button type="submit" class="sec">Adicionar unidade</button></form>';
    }

    function produtosTxt(c) {
        var p = c.produtos || [], l = [];
        if (p.indexOf('router') >= 0) l.push('Router');
        if (p.indexOf('integracao') >= 0) l.push('Worklist + integração' + (c.integracao_sistema ? ' com ' + c.integracao_sistema : ''));
        else if (p.indexOf('worklist') >= 0) l.push('Worklist');
        return l.join(' · ');
    }
    // Valores acordados por modalidade (o resto do contrato fica com o comercial/financeiro)
    var reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
    function precosHtml(l) {
        if (!l || !l.length) return '';
        return '<table class="im-precos"><thead><tr><th>Modalidade acordada</th><th>Valor por exame</th><th>Urgência</th></tr></thead><tbody>' +
            l.map(function (p) {
                return '<tr><td><b>' + esc(p.modalidade) + '</b>' + (p.descricao ? ' <span class="tag">' + esc(p.descricao) + '</span>' : '') + '</td>' +
                       '<td>' + reais.format(Number(p.valor)) + '</td><td>' + (p.valor_urgencia != null ? reais.format(Number(p.valor_urgencia)) : '—') + '</td></tr>';
            }).join('') + '</tbody></table>';
    }

    // Resumo do contrato que originou a implantação: modalidades e valores acordados (sem mínimo, pagamento etc.)
    function contratoHtml(i) {
        var c = contratos[i.id];
        if (c === undefined) {
            contratos[i.id] = null;
            rpc('contrato_da_implantacao', { p_implantacao: i.id })
                .then(function (r) { contratos[i.id] = r || false; desenharSeLivre(); })
                .catch(function () { contratos[i.id] = false; });
            return '<div class="im-contrato"><span class="tag">Carregando o contrato…</span></div>';
        }
        if (!c) return c === null ? '<div class="im-contrato"><span class="tag">Carregando o contrato…</span></div>' : '';
        var data = function (iso) { if (!iso) return '—'; var p = String(iso).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; };
        return '<div class="im-contrato"><div class="im-contrato-topo"><strong>📑 Contrato ' + esc(c.numero || '') + '</strong>' +
            '<span class="tag">aprovado pelo comercial · início ' + data(c.inicio) + '</span></div>' +
            '<div class="im-contrato-grid">' +
              (c.precos ? '' : '<div><span class="tag">Modalidades contratadas</span><b>' + esc((c.modalidades || []).join(', ') || '—') + '</b></div>') +
              '<div><span class="tag">Unidades no contrato</span><b>' + esc((c.unidades || []).map(function (u) { return u.nome + (u.cidade ? ' (' + u.cidade + (u.uf ? '/' + u.uf : '') + ')' : ''); }).join(', ') || '—') + '</b></div>' +
              (c.contato ? '<div><span class="tag">Contato do cliente</span><b>' + esc(c.contato) + '</b></div>' : '') +
              '<div><span class="tag">Produtos contratados</span><b>' + esc(produtosTxt(c) || 'não informados') + '</b></div>' +
            '</div>' + precosHtml(c.precos) +
            (typeof StoragesPacs !== 'undefined' && c.cliente_id ? '<div class="im-storages"><div class="im-storages-topo"><strong>Armazenamento</strong>' +
                (c.armazenamento || c.armazenamento_capacidade || c.armazenamento_guarda ? '<span>' + esc([{ padrao: 'Padrão', acordado: 'Acordado' }[c.armazenamento] || '', c.armazenamento_capacidade, c.armazenamento_guarda ? 'guarda de ' + c.armazenamento_guarda : '', c.armazenamento_obs].filter(Boolean).join(' · ')) + '</span>' : '<span class="tag">não informado</span>') + '</div>' +
                '<div class="im-storages-topo"><span class="tag">Storages (URL do PACS)</span>' +
                '<button type="button" class="at-link" data-im="storages" data-id="' + i.id + '">editar</button></div>' +
                StoragesPacs.listaHtml(c.storages, 'Nenhum storage informado ainda.') + '</div>' : '') +
            (c.obs ? '<p class="im-contrato-obs">📝 ' + esc(c.obs) + '</p>' : '') + '</div>';
    }

    // Acompanhamento: comentários do implantador (e do comercial, quando veio de contrato)
    function acompanhamentoHtml(i) {
        if (!comComentarios) return '<div class="im-acomp"><span class="tag">💬 Acompanhamento: falta rodar o supabase/14_acompanhamento_implantacao.sql.</span></div>';
        var l = comentariosDe(i.id), pend = pendencia(i.id);
        return '<div class="im-acomp"><div class="im-acomp-topo"><strong>💬 Acompanhamento</strong>' +
                 (i.contrato_id ? '<span class="tag">o comercial vê e também pode comentar</span>' : '') + '</div>' +
               '<form class="im-acomp-form" data-im="comentar" data-id="' + i.id + '">' +
                 '<div class="im-atalhos">' + ATALHOS.map(function (a, k) { return '<button type="button" class="im-atalho" data-im="atalho" data-k="' + k + '">' + esc(a[1]) + '</button>'; }).join('') + '</div>' +
                 '<textarea rows="2" placeholder="Como está a implantação? Ex.: Router instalado na Matriz, falta o acesso ao servidor."></textarea>' +
                 '<div class="im-acomp-acoes"><label class="pw-check"><input type="checkbox" class="im-eh-pend"' + '> ⏳ É uma pendência (implantação parada)</label>' +
                 '<button type="submit">Registrar</button></div>' +
               '</form>' +
               (l.length ? '<ol class="im-coments">' + l.slice(0, 50).map(comentarioHtml).join('') + '</ol>' : '<p class="tag">Nenhum registro ainda.</p>') +
               (pend ? '' : '') + '</div>';
    }
    function comentarioHtml(c) {
        var tipo = c.tipo === 'pendencia' ? '<span class="im-tipo im-tipo-pend">⏳ Pendência</span>' : c.tipo === 'resolvido' ? '<span class="im-tipo im-tipo-ok">✅ Resolvido</span>' : '';
        return '<li class="im-coment im-area-' + c.area + '"><div><b>' + esc(c.autor_nome) + '</b> <span class="im-area">' + (c.area === 'comercial' ? 'Comercial' : 'Implantação') + '</span> ' + tipo +
               ' <span class="tag">' + quando(c.criado_em) + '</span></div><p>' + esc(c.texto) + '</p></li>';
    }

    function abasModo(atual) {
        return '<div class="im-abas" role="tablist" aria-label="Visualização">' + [['quadro', 'Quadro'], ['lista', 'Lista']].map(function (m) {
            return '<button type="button" role="tab" aria-selected="' + (m[0] === atual) + '" class="' + (m[0] === atual ? 'ativo' : '') + '" data-im="modo" data-modo="' + m[0] + '">' + m[1] + '</button>';
        }).join('') + '</div>';
    }
    // ---------- Quadro (kanban) ----------
    var COLUNAS = [['planejada', 'Nova'], ['andamento', 'Em andamento'], ['concluida', 'Concluída']];
    var COLUNAS_INT = [['pendente', 'A integrar'], ['concluida', 'Integrada']];
    function colunaDe(i) { return i.status === 'pausada' ? 'andamento' : i.status; }
    function cardQuadro(i) {
        var p = progressoImpl(i.id), n = unidadesDe(i.id).length, pend = pendencia(i.id), k = COLUNAS.findIndex(function (c) { return c[0] === colunaDe(i); });
        return '<div class="im-kcard" draggable="true" data-quadro="impl" data-id="' + i.id + '" tabindex="0">' +
            '<div class="im-kcard-topo"><strong>' + esc(i.cliente) + '</strong>' + (i.status === 'pausada' ? '<span class="im-st im-st-pausada">Pausada</span>' : '') + '</div>' +
            '<div class="im-kchips">' + (i.contrato_id ? '<span class="im-kchip" title="Veio de um contrato aprovado">Contrato</span>' : '') + (i.integracao_status ? '<span class="im-kchip im-kchip-int">Integração · ' + esc(i.integracao_sistema || '—') + (i.integracao_status === 'concluida' ? ' ✓' : '') + '</span>' : '') + '</div>' +
            (pend ? '<span class="im-card-pend im-kpend">' + esc(pend.texto) + '</span>' : '') +
            barra(p) +
            '<div class="im-kresp">' + (i.responsavel_id ? '<span class="im-kavatar" title="' + esc(i.responsavel_nome || '') + '">' + esc(String(i.responsavel_nome || '?').split(/\s+/).map(function (x) { return x[0]; }).join('').slice(0, 2).toUpperCase()) + '</span><span>' + esc(i.responsavel_nome || '') + '</span>' : '<button type="button" class="im-pegar im-pegar-mini" data-im="pegar" data-id="' + i.id + '">Pegar</button>') +
              '<span class="im-kmeta">' + n + ' unid. · ' + p.feitos + '/' + p.total + '</span></div>' +
            '<div class="im-kmover">' +
              (k > 0 ? '<button type="button" class="at-link" data-im="mover" data-id="' + i.id + '" data-para="' + COLUNAS[k - 1][0] + '" title="Voltar para ' + COLUNAS[k - 1][1] + '">◀</button>' : '<span></span>') +
              '<button type="button" class="at-link" data-im="painel" data-id="' + i.id + '">abrir</button>' +
              (k < COLUNAS.length - 1 ? '<button type="button" class="at-link" data-im="mover" data-id="' + i.id + '" data-para="' + COLUNAS[k + 1][0] + '" title="Mover para ' + COLUNAS[k + 1][1] + '">▶</button>' : '<span></span>') +
            '</div></div>';
    }
    function cardIntegracao(i) {
        var feito = i.integracao_status === 'concluida';
        return '<div class="im-kcard im-kcard-int" draggable="true" data-quadro="int" data-id="' + i.id + '" tabindex="0">' +
            '<strong>Integração com ' + esc(i.integracao_sistema || '—') + '</strong>' +
            '<span class="tag">' + esc(i.cliente) + (i.responsavel_nome ? ' · ' + esc(i.responsavel_nome) : '') + '</span>' +
            (feito && i.integracao_concluida_em ? '<span class="tag">integrada em ' + quando(i.integracao_concluida_em) + '</span>' : '') +
            '<div class="im-kmover">' +
              (feito ? '<button type="button" class="at-link" data-im="mover-int" data-id="' + i.id + '" data-para="pendente">◀</button>' : '<span></span>') +
              '<button type="button" class="at-link" data-im="painel" data-id="' + i.id + '">abrir</button>' +
              (!feito ? '<button type="button" class="at-link" data-im="mover-int" data-id="' + i.id + '" data-para="concluida">▶</button>' : '<span></span>') +
            '</div></div>';
    }
    function painelHtml() {
        var i = dados.implantacoes.find(function (x) { return x.id === sel; });
        return '<div class="im-painel-fundo" data-im="fechar-painel"></div>' +
            '<aside class="im-painel" role="dialog" aria-modal="false" aria-label="Implantação ' + esc(i ? i.cliente : '') + '">' +
              '<div class="im-painel-topo"><strong class="im-painel-tit">' + esc(i ? i.cliente : 'Implantação') + '</strong><span class="ct-espaco"></span>' +
                '<button type="button" class="at-link" data-im="abrir-lista" data-id="' + sel + '" title="Abrir na Lista, em tela cheia">tela cheia</button>' +
                '<button type="button" class="im-painel-x" data-im="fechar-painel" aria-label="Fechar">✕</button></div>' +
              '<div class="im-painel-corpo im-detalhe">' + detalhe() + '</div>' +
            '</aside>';
    }
    function quadroHtml() {
        var recente = function (i) { return !i.concluida_em || (Date.now() - new Date(i.concluida_em).getTime()) < 30 * 86400000; };
        var cols = COLUNAS.map(function (c) {
            var l = dados.implantacoes.filter(function (i) { return colunaDe(i) === c[0] && (c[0] !== 'concluida' || recente(i)); });
            return '<section class="im-kcol" data-quadro="impl" data-col="' + c[0] + '"><h3><i class="im-dot im-dot-' + c[0] + '"></i>' + c[1] + ' <span class="im-kconta">' + l.length + '</span></h3>' +
                   (c[0] === 'concluida' ? '<p class="tag">últimos 30 dias</p>' : '') +
                   '<div class="im-kcards">' + (l.map(cardQuadro).join('') || '<p class="im-kvazio">Arraste para cá</p>') + '</div></section>';
        }).join('');
        var comInt = dados.implantacoes.filter(function (i) { return i.integracao_status; });
        var colsInt = COLUNAS_INT.map(function (c) {
            var l = comInt.filter(function (i) { return i.integracao_status === c[0] && (c[0] !== 'concluida' || !i.integracao_concluida_em || (Date.now() - new Date(i.integracao_concluida_em).getTime()) < 30 * 86400000); });
            return '<section class="im-kcol" data-quadro="int" data-col="' + c[0] + '"><h3><i class="im-dot im-dot-int-' + c[0] + '"></i>' + c[1] + ' <span class="im-kconta">' + l.length + '</span></h3>' +
                   '<div class="im-kcards">' + (l.map(cardIntegracao).join('') || '<p class="im-kvazio">Arraste para cá</p>') + '</div></section>';
        }).join('');
        return '<div class="im-quadro">' +
            '<div class="im-quadro-topo">' + abasModo('quadro') + '<span class="tag">Arraste os cards para mudar a etapa (ou use ◀ ▶).</span>' +
              '<span class="ct-espaco"></span><button type="button" data-im="nova">+ Nova implantação</button></div>' +
            '<div class="im-kanban">' + cols + '</div>' +
            (comInt.length ? '<h2 class="im-quadro-sub">Integrações</h2><p class="tag">Implantações com Worklist + integração. Ao mover para <b>Integrada</b>, o item da integração é marcado no checklist.</p>' +
                '<div class="im-kanban im-kanban-int">' + colsInt + '</div>' : '') +
            '</div>';
    }
    function moverImpl(id, status) {
        var i = dados.implantacoes.find(function (x) { return x.id === id; }); if (!i || colunaDe(i) === status) return;
        rpc('atualizar_implantacao', { p_id: id, p_status: status, p_grupo: i.grupo_link || '', p_contato: i.contato || '', p_obs: i.observacoes || '', p_responsavel: null })
            .then(function () { if (status === 'concluida') ctx.aviso('🎉 Implantação de ' + i.cliente + ' concluída!'); return aposAcao(); }).catch(falhou);
    }
    function moverInt(id, status) {
        var i = dados.implantacoes.find(function (x) { return x.id === id; }); if (!i || i.integracao_status === status) return;
        rpc('mover_integracao', { p_id: id, p_status: status })
            .then(function () { if (status === 'concluida') ctx.aviso('🔗 Integração com ' + (i.integracao_sistema || '') + ' concluída (' + i.cliente + ').'); return aposAcao(); })
            .catch(function (e) { falhou(/mover_integracao|schema cache/i.test(e.message) ? new Error('Falta rodar o supabase/15_kanban_implantacao.sql.') : e); });
    }

    function unidadeHtml(u) {
        var its = itensDe(u.id), p = progresso(its);
        return '<div class="im-uni' + (p.total && p.feitos === p.total ? ' completa' : '') + '">' +
            '<div class="im-uni-topo"><strong>' + esc(u.nome) + '</strong><span class="tag">' + p.feitos + '/' + p.total + '</span></div>' + barra(p) +
            '<ul class="im-itens">' + its.map(function (it) {
                return '<li class="' + (it.feito ? 'feito' : '') + '"><label><input type="checkbox" data-im="item" data-id="' + it.id + '"' + (it.feito ? ' checked' : '') + '> ' +
                       '<span>' + esc(it.titulo) + '</span></label>' +
                       (it.feito ? '<small class="tag">' + esc(it.feito_por || '') + ' · ' + quando(it.feito_em) + '</small>'
                                 : '<button type="button" class="im-x" data-im="tirar-item" data-id="' + it.id + '" aria-label="Remover item ' + esc(it.titulo) + '">✕</button>') + '</li>';
            }).join('') + '</ul>' +
            '<form class="im-add-item" data-im="add-item" data-id="' + u.id + '"><label class="at-oculto" for="imIt' + u.id + '">Novo item</label>' +
              '<input type="text" id="imIt' + u.id + '" placeholder="+ item (Enter para adicionar)"></form>' +
            '<button type="button" class="at-link" data-im="link-lote" data-nome="' + esc(u.nome) + '">📋 Link de cadastro em lote desta unidade</button>' +
        '</div>';
    }

    // ---------- Storages do PACS (23_storages_pacs.sql): o time corrige/preenche a URL ----------
    function editarStorages(id) {
        var c = contratos[id]; if (!c || !c.cliente_id) return;
        ctx.modal('<h2>Storages (URL do PACS)</h2><p class="tag">' + esc(c.cliente || '') + ' · unidades que usam o mesmo storage ficam no mesmo item.</p>' +
                  '<div id="imStBox"><p class="tag">Carregando…</p></div><p class="at-login-msg" id="imStMsg" role="alert"></p>' +
                  '<div class="ct-acoes-form"><button type="button" id="imStSalvar" disabled>Salvar</button></div>', true);
        var box = document.getElementById('imStBox'), msg = document.getElementById('imStMsg'), bt = document.getElementById('imStSalvar'), ed = null;
        rpc('storages_do_cliente', { p_cliente: c.cliente_id, p_contrato: c.id }).then(function (r) {
            ed = StoragesPacs.editor(box, (r.unidades || []).map(function (u) { return { id: u.id, nome: u.nome }; }), r.storages || []);
            bt.disabled = false;
        }).catch(function (e) { box.innerHTML = '<p class="tag">' + esc(/storages_do_cliente|schema cache/i.test(e.message) ? 'Falta rodar o supabase/23_storages_pacs.sql.' : e.message) + '</p>'; });
        bt.onclick = function () {
            if (!ed) return; msg.textContent = '';
            if (ed.erro()) { msg.textContent = ed.erro(); return; }
            bt.disabled = true;
            rpc('salvar_storages', { p_cliente: c.cliente_id, p: ed.dados() }).then(function () {
                var x = bt.closest('.at-modal') && bt.closest('.at-modal').querySelector('.at-modal-x'); if (x) x.click(); else { var f = bt.closest('.at-modal-fundo'); if (f) f.remove(); }
                ctx.aviso('Storages salvos.');
                delete contratos[id]; desenhar();
            }).catch(function (e) { bt.disabled = false; msg.textContent = e.message; });
        };
    }

    // ---------- Ações ----------
    function abrirPainel(id) {
        sel = id; painel = true; desenhar();
        var x = el.querySelector('.im-painel-x'); if (x) x.focus({ preventScroll: true });
    }
    function fecharPainel() {
        if (!painel) return;
        var id = sel; painel = false; desenhar();
        var c = el.querySelector('.im-kcard[data-id="' + id + '"]'); if (c) c.focus({ preventScroll: true });
    }
    function falhou(e) { alert(e.message); }
    function aposAcao() { return carregar().then(desenhar); }

    function ligarEventos() {
        el.addEventListener('click', function (e) {
            // Quadro: clicar no card abre o detalhe numa aba lateral (sem ir para a Lista)
            var card = e.target.closest('.im-kcard');
            if (card && !e.target.closest('[data-im], a, button, input, select, label, textarea')) {
                var cid = Number(card.dataset.id);
                if (painel && sel === cid) fecharPainel(); else abrirPainel(cid);
                return;
            }
            var b = e.target.closest('[data-im]'); if (!b || b.tagName === 'FORM' || b.tagName === 'SELECT') return;
            var id = Number(b.dataset.id), acao = b.dataset.im;
            if (acao === 'abrir') { sel = id; desenhar(); }
            if (acao === 'nova') abrirNova();
            if (acao === 'editar') abrirEdicao(id);
            if (acao === 'tirar-item') rpc('remover_item_implantacao', { p_item: id }).then(aposAcao).catch(falhou);
            if (acao === 'link-lote') linkLote(b.dataset.nome);
            if (acao === 'chamar') chamarCliente(id);
            if (acao === 'modo') { painel = false; modo = b.dataset.modo; try { localStorage.setItem('im-modo', modo); } catch (e2) {} desenhar(); }
            if (acao === 'abrir-lista') { sel = id; painel = false; modo = 'lista'; try { localStorage.setItem('im-modo', modo); } catch (e2) {} desenhar(); }
            if (acao === 'painel') abrirPainel(id);
            if (acao === 'fechar-painel') fecharPainel();
            if (acao === 'mover') moverImpl(id, b.dataset.para);
            if (acao === 'pegar') rpc('assumir_implantacao', { p_id: id }).then(function () { ctx.aviso('🙋 Implantação é sua agora.'); return aposAcao(); })
                .catch(function (e2) { falhou(/assumir_implantacao|schema cache/i.test(e2.message) ? new Error('Falta rodar o supabase/16_acesso_implantacao.sql.') : e2); });
            if (acao === 'mover-int') moverInt(id, b.dataset.para);
            if (acao === 'storages') editarStorages(id);
            if (acao === 'atalho') {
                var f = b.closest('form'), a = ATALHOS[Number(b.dataset.k)];
                f.querySelector('textarea').value = a[2]; f.querySelector('.im-eh-pend').checked = a[0] === 'pendencia'; f.querySelector('textarea').focus();
            }
            if (acao === 'resolver') {
                var txt = prompt('O que resolveu a pendência?', 'Pendência resolvida.');
                if (txt) rpc('comentar_implantacao', { p_impl: id, p_texto: txt, p_tipo: 'resolvido' }).then(aposAcao).catch(falhou);
            }
        });
        el.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && painel && !document.querySelector('.at-modal-fundo')) { e.preventDefault(); fecharPainel(); return; }
            var card = e.target.classList && e.target.classList.contains('im-kcard') ? e.target : null;
            if (card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); abrirPainel(Number(card.dataset.id)); }
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && painel && el && document.body.contains(el) && !el.contains(document.activeElement) && !document.querySelector('.at-modal-fundo')) fecharPainel();
        });
        el.addEventListener('dragstart', function (e) {
            var c = e.target.closest && e.target.closest('.im-kcard'); if (!c) return;
            arrastando = { id: Number(c.dataset.id), quadro: c.dataset.quadro };
            e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', c.dataset.id);
            c.classList.add('arrastando');
        });
        el.addEventListener('dragend', function (e) {
            var c = e.target.closest && e.target.closest('.im-kcard'); if (c) c.classList.remove('arrastando');
            el.querySelectorAll('.im-kcol.sobre').forEach(function (x) { x.classList.remove('sobre'); });
        });
        el.addEventListener('dragover', function (e) {
            var col = e.target.closest && e.target.closest('.im-kcol');
            if (!col || !arrastando || col.dataset.quadro !== arrastando.quadro) return;
            e.preventDefault(); e.dataTransfer.dropEffect = 'move';
            el.querySelectorAll('.im-kcol.sobre').forEach(function (x) { if (x !== col) x.classList.remove('sobre'); });
            col.classList.add('sobre');
        });
        el.addEventListener('drop', function (e) {
            var col = e.target.closest && e.target.closest('.im-kcol');
            if (!col || !arrastando || col.dataset.quadro !== arrastando.quadro) return;
            e.preventDefault(); col.classList.remove('sobre');
            var a = arrastando; arrastando = null;
            if (a.quadro === 'impl') moverImpl(a.id, col.dataset.col); else moverInt(a.id, col.dataset.col);
        });
        el.addEventListener('change', function (e) {
            var t = e.target, acao = t.dataset.im, id = Number(t.dataset.id);
            if (acao === 'filtro') { filtro = t.value; sel = null; desenhar(); }
            if (acao === 'item') rpc('marcar_item_implantacao', { p_item: id, p_feito: t.checked }).then(aposAcao).catch(function (e2) { t.checked = !t.checked; falhou(e2); });
            if (acao === 'resp' && !t.value) { rpc('assumir_implantacao', { p_id: id, p_soltar: true }).then(aposAcao).catch(falhou); return; }
            if (acao === 'status' || acao === 'resp') {
                var i = dados.implantacoes.find(function (x) { return x.id === id; });
                rpc('atualizar_implantacao', { p_id: id, p_status: acao === 'status' ? t.value : i.status, p_grupo: i.grupo_link || '', p_contato: i.contato || '',
                                               p_obs: i.observacoes || '', p_responsavel: acao === 'resp' ? t.value : null })
                    .then(function () { if (acao === 'status' && t.value === 'concluida') ctx.aviso('🎉 Implantação de ' + i.cliente + ' concluída!'); return aposAcao(); }).catch(falhou);
            }
        });
        el.addEventListener('submit', function (e) {
            e.preventDefault();
            if (e.target.dataset.im === 'comentar') {
                var fc = e.target, ta = fc.querySelector('textarea'), tx = ta.value.trim();
                if (!tx) { ta.focus(); return; }
                rpc('comentar_implantacao', { p_impl: Number(fc.dataset.id), p_texto: tx, p_tipo: fc.querySelector('.im-eh-pend').checked ? 'pendencia' : 'nota' })
                    .then(function () { ta.value = ''; return aposAcao(); }).catch(falhou);
                return;
            }
            var f = e.target, inp = f.querySelector('input'), v = inp.value.trim(), id = Number(f.dataset.id);
            if (!v) return;
            if (f.dataset.im === 'add-item') rpc('adicionar_item_implantacao', { p_unidade: id, p_titulo: v }).then(function () { inp.value = ''; return aposAcao(); }).then(function () {
                var de_novo = document.getElementById('imIt' + id); if (de_novo) de_novo.focus(); }).catch(falhou);
            if (f.dataset.im === 'add-unidade') rpc('adicionar_unidade_implantacao', { p_implantacao: id, p_nome: v, p_itens: CHECKLIST_PADRAO }).then(function () { inp.value = ''; return aposAcao(); }).catch(falhou);
        });
        el.addEventListener('focusout', function () { setTimeout(function () { if (pendente) desenharSeLivre(); }, 50); });
    }

    function abrirNova() {
        var eu = Auth.perfil(), colegas = ctx.colegas() || [];
        ctx.modal(
            '<h2>🏗 Nova implantação</h2>' +
            '<form class="at-form" id="imNova">' +
              '<label for="imCli">Cliente / empresa</label><input type="text" id="imCli" placeholder="Ex.: Rede Analytica" required>' +
              '<label for="imQtd">Quantas unidades vão ser implantadas?</label><input type="number" id="imQtd" min="1" max="20" value="1">' +
              '<div id="imUnis" class="im-unis-form"></div>' +
              '<fieldset class="at-formato"><legend>Checklist de cada unidade</legend><div id="imChecks" class="im-checks"></div>' +
                '<div class="im-novo-check"><input type="text" id="imOutro" placeholder="Outro item (ex.: Teste de envio com o equipamento)" aria-label="Outro item do checklist">' +
                '<button type="button" class="sec" id="imOutroBtn">Adicionar</button></div></fieldset>' +
              '<label for="imGrupo">Link do grupo de WhatsApp (opcional)</label><input type="text" id="imGrupo" placeholder="https://chat.whatsapp.com/...">' +
              '<label for="imContato">Contato da unidade (opcional)</label><input type="text" id="imContato" placeholder="Ex.: Carlos (T.I.) · (11) 91234-5678">' +
              '<label for="imRespN">Responsável</label><select id="imRespN">' + colegas.map(function (c) {
                  return '<option value="' + esc(c.id) + '"' + (eu && c.id === eu.id ? ' selected' : '') + '>' + esc(c.nome) + '</option>'; }).join('') + '</select>' +
              '<label for="imObs">Observações (opcional)</label><textarea id="imObs" rows="2" placeholder="Ex.: go-live previsto para 02/12"></textarea>' +
              '<div class="erro" id="imErro" role="alert"></div>' +
              '<button type="submit">Criar implantação</button>' +
            '</form>');
        var qtd = document.getElementById('imQtd'), unis = document.getElementById('imUnis'), checks = document.getElementById('imChecks');
        var desenharUnis = function () {
            var n = Math.max(1, Math.min(20, Number(qtd.value) || 1)), antigos = Array.prototype.map.call(unis.querySelectorAll('input'), function (x) { return x.value; });
            unis.innerHTML = Array.from({ length: n }, function (_, k) {
                return '<label for="imU' + k + '">Nome da unidade ' + (k + 1) + '</label><input type="text" id="imU' + k + '" value="' + esc(antigos[k] || '') + '" placeholder="Ex.: Analytica Jardim Redentor (RJ)">';
            }).join('');
        };
        var addCheck = function (titulo, marcado) {
            var l = document.createElement('label');
            l.innerHTML = '<input type="checkbox"' + (marcado ? ' checked' : '') + '> <span></span>';
            l.querySelector('span').textContent = titulo;
            checks.appendChild(l);
        };
        CHECKLIST_PADRAO.forEach(function (t) { addCheck(t, true); });
        desenharUnis();
        qtd.addEventListener('input', desenharUnis);
        var outro = document.getElementById('imOutro');
        var addOutro = function () { if (outro.value.trim()) { addCheck(outro.value.trim(), true); outro.value = ''; outro.focus(); } };
        document.getElementById('imOutroBtn').addEventListener('click', addOutro);
        outro.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); addOutro(); } });
        document.getElementById('imCli').focus();

        document.getElementById('imNova').addEventListener('submit', function (e) {
            e.preventDefault();
            var erroEl = document.getElementById('imErro'), btn = e.target.querySelector('button[type=submit]');
            var cliente = document.getElementById('imCli').value.trim();
            var nomes = Array.prototype.map.call(unis.querySelectorAll('input'), function (x) { return x.value.trim(); });
            var itens = Array.prototype.filter.call(checks.querySelectorAll('label'), function (l) { return l.querySelector('input').checked; })
                                       .map(function (l) { return l.querySelector('span').textContent; });
            var grupo = document.getElementById('imGrupo').value.trim();
            if (cliente.length < 2) { erroEl.textContent = 'Informe o cliente.'; return; }
            if (nomes.some(function (n) { return !n; })) { erroEl.textContent = 'Preencha o nome de todas as unidades.'; return; }
            if (!itens.length) { erroEl.textContent = 'Marque pelo menos um item do checklist.'; return; }
            if (grupo && !/^https:\/\//.test(grupo)) { erroEl.textContent = 'O link do grupo precisa começar com https://'; return; }
            btn.disabled = true; btn.textContent = 'Criando...';
            rpc('criar_implantacao', { p_cliente: cliente, p_unidades: nomes, p_itens: itens, p_grupo: grupo,
                                       p_contato: document.getElementById('imContato').value.trim(), p_obs: document.getElementById('imObs').value.trim(),
                                       p_responsavel: document.getElementById('imRespN').value || null, p_setor: 'impl' })
                .then(function (id) {
                    document.querySelector('.at-modal-fundo').remove();
                    sel = id; filtro = 'abertas';
                    ctx.aviso('🏗 Implantação de ' + cliente + ' criada com ' + nomes.length + ' unidade' + (nomes.length > 1 ? 's' : '') + '.');
                    return aposAcao();
                })
                .catch(function (e2) { erroEl.textContent = e2.message; btn.disabled = false; btn.textContent = 'Criar implantação'; });
        });
    }

    function abrirEdicao(id) {
        var i = dados.implantacoes.find(function (x) { return x.id === id; }); if (!i) return;
        ctx.modal(
            '<h2>Editar dados · ' + esc(i.cliente) + '</h2>' +
            '<form class="at-form" id="imEdit">' +
              '<label for="imEGrupo">Link do grupo de WhatsApp</label><input type="text" id="imEGrupo" value="' + esc(i.grupo_link || '') + '" placeholder="https://chat.whatsapp.com/...">' +
              '<label for="imEContato">Contato da unidade</label><input type="text" id="imEContato" value="' + esc(i.contato || '') + '">' +
              '<label for="imEObs">Observações</label><textarea id="imEObs" rows="3"></textarea>' +
              ('integracao_status' in i ? '<label for="imEInt">Integração do Worklist com o sistema (deixe vazio se não tem)</label>' +
                  '<input type="text" id="imEInt" list="imSistemas" value="' + esc(i.integracao_sistema || '') + '" placeholder="Ex.: Tasy, MV Soul, Pixeon">' +
                  '<datalist id="imSistemas"><option value="Tasy"><option value="MV Soul"><option value="Pixeon"><option value="Philips"><option value="Wareline"><option value="Smart"><option value="Benner"></datalist>' : '') +
              '<div class="erro" id="imEErro" role="alert"></div><button type="submit">Salvar</button></form>');
        document.getElementById('imEObs').value = i.observacoes || '';
        document.getElementById('imEdit').addEventListener('submit', function (e) {
            e.preventDefault();
            var g = document.getElementById('imEGrupo').value.trim();
            if (g && !/^https:\/\//.test(g)) { document.getElementById('imEErro').textContent = 'O link do grupo precisa começar com https://'; return; }
            rpc('atualizar_implantacao', { p_id: id, p_status: i.status, p_grupo: g, p_contato: document.getElementById('imEContato').value.trim(),
                                           p_obs: document.getElementById('imEObs').value.trim(), p_responsavel: null })
                .then(function () {
                    var ei = document.getElementById('imEInt');
                    if (ei && ei.value.trim() !== (i.integracao_sistema || '')) return rpc('definir_integracao', { p_id: id, p_sistema: ei.value.trim() });
                })
                .then(function () { document.querySelector('.at-modal-fundo').remove(); return aposAcao(); })
                .catch(function (e2) { document.getElementById('imEErro').textContent = e2.message; });
        });
    }

    // ---------- Chamar o cliente ----------
    // Abre o WhatsApp com a mensagem pronta e registra o contato como chamado no Atendimento (fica com você).
    function foneWhats(t) {
        var m = String(t || '').match(/\+?\d[\d\s().\-]{8,}\d/); if (!m) return '';
        var d = m[0].replace(/\D/g, '').replace(/^0+/, '');
        if (d.length === 10 || d.length === 11) d = '55' + d;
        return d.length >= 12 && d.length <= 13 ? d : '';
    }
    function chamarCliente(id) {
        var i = dados.implantacoes.find(function (x) { return x.id === id; }); if (!i) return;
        var us = unidadesDe(id), eu = (Auth.perfil() && Auth.perfil().nome) || 'equipe';
        var contatoNome = String(i.contato || '').split('·')[0].trim();
        if (/\d{4}/.test(contatoNome)) contatoNome = '';
        var fone = foneWhats(i.contato);
        var hora = new Date().getHours(), saud = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
        var texto = function (unidade, nome) {
            return saud + (nome ? ', ' + nome : '') + '! Aqui é ' + eu + ', da equipe de Implantação da Onelaudos. ' +
                   'Estou entrando em contato sobre a implantação ' + (unidade ? 'da ' + (/^unidade\b/i.test(unidade) ? unidade : 'unidade ' + unidade) : 'de ' + i.cliente) + '. Podemos alinhar os próximos passos?';
        };
        ctx.modal('<h2>📞 Chamar cliente · ' + esc(i.cliente) + '</h2>' +
            '<form class="at-form im-chamar" id="imChamar" novalidate>' +
              '<label for="imCNome">Falar com</label><input type="text" id="imCNome" value="' + esc(contatoNome) + '" placeholder="Nome do contato (ex.: Carlos do T.I.)">' +
              '<label for="imCFone">WhatsApp / telefone</label><input type="text" id="imCFone" inputmode="tel" value="' + esc(fone ? '+' + fone : '') + '" placeholder="(11) 99999-0000">' +
              (us.length > 1 ? '<label for="imCUni">Unidade</label><select id="imCUni"><option value="">Todas / geral</option>' +
                  us.map(function (u) { return '<option>' + esc(u.nome) + '</option>'; }).join('') + '</select>' : '') +
              '<label for="imCMsg">Mensagem</label><textarea id="imCMsg" rows="5"></textarea>' +
              '<label class="pw-check"><input type="checkbox" id="imCReg" checked> Registrar como chamado no Atendimento (fica com você, com a mensagem no histórico)</label>' +
              '<p class="at-login-msg" id="imCErro" role="alert"></p>' +
              '<div class="im-chamar-acoes"><button type="submit" id="imCZap">💬 Chamar no WhatsApp</button>' +
              '<button type="button" class="sec" id="imCSo">Só registrar o chamado</button></div>' +
            '</form>');
        var $ = function (x) { return document.getElementById(x); };
        var montar = function () { $('imCMsg').value = texto($('imCUni') ? $('imCUni').value : (us.length === 1 ? us[0].nome : ''), $('imCNome').value.trim()); };
        var editado = false;
        $('imCMsg').addEventListener('input', function () { editado = true; });
        ['imCNome', 'imCUni'].forEach(function (x) { if ($(x)) $(x).addEventListener($(x).tagName === 'SELECT' ? 'change' : 'input', function () { if (!editado) montar(); }); });
        montar();
        var registrar = async function () {
            var unidade = $('imCUni') ? $('imCUni').value : (us.length === 1 ? us[0].nome : '');
            var setor = i.setor || 'impl', cliente = cli();
            var r = await cliente.rpc('criar_chamado', { p_setor: setor, p_nome: $('imCNome').value.trim() || i.cliente, p_local: unidade || i.cliente,
                p_fone: $('imCFone').value.trim(), p_canal: 'whatsapp_pessoal', p_texto: '📞 Contato ativo da equipe de Implantação · ' + i.cliente + (unidade ? ' · ' + unidade : ''), p_comigo: true });
            if (r.error) throw new Error(/criar_chamado|schema cache/i.test(r.error.message) ? 'Para registrar, falta o 07_chamado_manual.sql.' : r.error.message);
            var p = Auth.perfil();
            var r2 = await cliente.from('mensagens').insert({ chamado_id: r.data, tipo: 'agente', autor_id: p.id, autor_nome: p.nome, texto: $('imCMsg').value.trim() });
            if (r2.error) throw new Error(r2.error.message);
            return r.data;
        };
        var concluir = function (chamadoId) {
            var f = $('imChamar');
            f.innerHTML = '<p>✓ ' + (chamadoId ? 'Contato registrado no Atendimento (chamado #' + chamadoId + ', com você).' : 'Pronto.') + '</p>' +
                (chamadoId ? '<a class="btn" href="#/atendimento" id="imCAbrir">Abrir o chamado</a>' : '');
            var a = $('imCAbrir');
            if (a) a.addEventListener('click', function () { try { sessionStorage.setItem('at-abrir', String(chamadoId)); } catch (e) {} var fundo = document.querySelector('.at-modal-fundo'); if (fundo) fundo.remove(); });
        };
        $('imChamar').addEventListener('submit', function (e) {
            e.preventDefault();
            var num = foneWhats($('imCFone').value);
            if (!num) { $('imCErro').textContent = 'Informe um WhatsApp com DDD (ex.: 11 99999-0000).'; return; }
            if (!$('imCMsg').value.trim()) { $('imCErro').textContent = 'Escreva a mensagem.'; return; }
            var janela = window.open('https://wa.me/' + num + '?text=' + encodeURIComponent($('imCMsg').value.trim()), '_blank', 'noopener');
            if (!$('imCReg').checked) { concluir(null); return; }
            registrar().then(concluir).catch(function (e2) { $('imCErro').textContent = 'O WhatsApp abriu, mas não deu para registrar: ' + e2.message; });
            return janela;
        });
        $('imCSo').addEventListener('click', function () {
            if (!$('imCMsg').value.trim()) { $('imCErro').textContent = 'Escreva a mensagem.'; return; }
            registrar().then(concluir).catch(function (e2) { $('imCErro').textContent = e2.message; });
        });
    }

    // Link de cadastro em lote já com o nome da unidade (o T.I. manda todos os usuários de uma vez)
    function linkLote(unidade) {
        if (!CadastrosDB.ativo()) { alert('Os cadastros reais precisam de login e do 05_equipe_e_tempo_real.sql.'); return; }
        CadastrosDB.criarLink('impl', unidade, 'lote', null).then(function (token) {
            var link = Atendimento.linkCadastro(token, unidade, true);
            var texto = Atendimento.textoCadastro('link', unidade, true).replace('[LINK]', link);
            ctx.modal('<h2>📋 Cadastro em lote · ' + esc(unidade) + '</h2><p class="tag">Copie e mande no grupo da implantação ou para o T.I. As fichas chegam em 📋 Cadastros.</p>' +
                      '<form class="at-form"><textarea id="imLoteTxt" rows="8" readonly></textarea><button type="button" id="imLoteCop">Copiar mensagem</button></form>');
            document.getElementById('imLoteTxt').value = texto;
            document.getElementById('imLoteCop').addEventListener('click', function () {
                var b = this; navigator.clipboard.writeText(texto).then(function () { b.textContent = 'Copiado ✓'; });
            });
        }).catch(falhou);
    }

    return {
        padrao: CHECKLIST_PADRAO,
        // container: onde desenhar; contexto: { colegas(), aviso(texto), modal(html, largo) }
        abrir: function (container, contexto) {
            ctx = contexto;
            if (el !== container) { el = container; ligarEventos(); }
            el.innerHTML = '<p class="vazio">Carregando implantações...</p>';
            return carregar().then(function () { ligarCanal(); desenhar(); })
                .catch(function (e) { el.innerHTML = '<div class="at-sem-chat"><strong>Implantações indisponíveis</strong><span>' + esc(e.message) + '</span></div>'; });
        },
        parar: function () {
            if (canal) { cli().removeChannel(canal); canal = null; }
            dados = { implantacoes: [], unidades: [], itens: [], comentarios: [] }; sel = null;
        }
    };
})();