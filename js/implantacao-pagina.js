// ============================================================
// IMPLANTAÇÃO — aba própria no menu (#/implantacao)
//   * Mesmo login do Atendimento. Entra quem é admin ou tem setor (impl/med).
//   * O conteúdo (lista + checklist por unidade) vem de js/implantacoes.js.
//   * ImplantacaoAviso: número no menu com as implantações NOVAS (status "planejada",
//     ninguém começou ainda) + som e aviso quando chega uma, em qualquer página do site.
// Precisa do supabase/08_implantacoes.sql (e do 13 para os contratos virarem implantação).
// ============================================================
var ImplantacaoPagina = {
    colegas: [],
    // Admin ou quem tem acesso_implantacao. Antes do 16 (coluna não existe), vale o setor.
    temAcesso: function (p) {
        if (!p) return false;
        if (p.papel === 'admin') return true;
        return 'acesso_implantacao' in p ? !!p.acesso_implantacao : (p.setores || []).length > 0;
    },

    render: function (el) {
        var self = this;
        if (!this.ouvindoAuth) {
            this.ouvindoAuth = true;
            Auth.aoMudar(function () { if (location.hash.indexOf('#/implantacao') === 0) self.render(app); });
        }
        el.innerHTML = '<p class="vazio">Carregando...</p>';
        var ctx = { marca: 'Implantação', render: function (e) { self.render(e); } };
        Auth.estado().then(function (st) {
            if (location.hash.indexOf('#/implantacao') !== 0) return;
            if (st === 'demo') {
                el.innerHTML = '<div class="ct-sem"><h1>Implantação</h1><p class="vazio">As implantações precisam do login (Supabase configurado no <code>js/config.js</code>).</p></div>';
                return;
            }
            if (st === 'deslogado') return Atendimento.telaLogin.call(ctx, el);
            if (st === 'trocar-senha' || st === 'nova-senha') return Atendimento.telaSenha.call(ctx, el, st);
            self.abrir(el);
        }).catch(function (e) { Atendimento.telaLogin.call(ctx, el, e.message); });
    },

    // ---------- Comercial / financeiro: acompanhamento (só leitura) das implantações que vieram de contrato ----------
    abrirComercial: function (el, p) {
        var self = this, esc = Docs.esc.bind(Docs);
        el.innerHTML =
            '<div class="ip">' +
              '<header class="ct-topo ip-topo"><h1>Implantação</h1><span class="tag">Acompanhamento das implantações dos seus contratos</span><span class="ct-espaco"></span>' +
                '<a class="btn sec ip-link" href="#/contratos">Contratos</a>' +
                '<button type="button" class="sec" id="ipSair">Sair</button></header>' +
              '<div class="ip-com" id="ipCom"><p class="vazio">Carregando…</p></div>' +
            '</div>';
        el.querySelector('#ipSair').onclick = function () { Auth.sair().then(function () { self.render(el); }); };
        var box = el.querySelector('#ipCom');
        var COL = [['planejada', 'Nova', 'Aguardando um implantador pegar'], ['andamento', 'Em andamento', ''], ['concluida', 'Concluída', 'últimos 60 dias']];
        var colDe = function (i) { return i.status === 'pausada' ? 'andamento' : i.status; };
        var carregar = function () {
            Auth.cliente().rpc('implantacoes_comercial').then(function (r) {
                if (r.error) throw /implantacoes_comercial|schema cache/i.test(r.error.message) ? new Error('Falta rodar o supabase/19_acompanhamento_comercial.sql.') : r.error;
                var lista = r.data || [];
                box.innerHTML = '<div class="im-kanban">' + COL.map(function (c) {
                    var l = lista.filter(function (i) { return colDe(i) === c[0]; });
                    return '<section class="im-kcol"><h3><i class="im-dot im-dot-' + c[0] + '"></i>' + c[1] + ' <span class="im-kconta">' + l.length + '</span></h3>' +
                        (c[2] ? '<p class="tag ip-com-dica">' + c[2] + '</p>' : '') +
                        '<div class="im-kcards">' + (l.map(function (i) {
                            var pct = i.itens ? Math.round(i.feitos * 100 / i.itens) : 0;
                            var ini = String(i.responsavel || '?').split(/\s+/).map(function (x) { return x[0]; }).join('').slice(0, 2).toUpperCase();
                            return '<button type="button" class="im-kcard ip-com-card" data-contrato="' + i.contrato_id + '" data-cliente="' + esc(i.cliente) + '">' +
                                '<div class="im-kcard-topo"><strong>' + esc(i.cliente) + '</strong>' + (i.status === 'pausada' ? '<span class="im-st im-st-pausada">Pausada</span>' : '') + '</div>' +
                                '<div class="im-kchips"><span class="im-kchip">' + esc(i.numero || 'Contrato') + '</span>' +
                                  (i.integracao_status ? '<span class="im-kchip im-kchip-int">Integração · ' + esc(i.integracao_sistema || '—') + (i.integracao_status === 'concluida' ? ' ✓' : '') + '</span>' : '') + '</div>' +
                                (i.pendencia ? '<span class="im-kpend">' + esc(i.pendencia.texto) + '</span>' : '') +
                                '<div class="im-barra"><i style="width:' + pct + '%"></i></div>' +
                                '<div class="im-kresp">' + (i.responsavel ? '<span class="im-kavatar">' + esc(ini) + '</span><span>' + esc(i.responsavel) + '</span>' : '<span class="im-semresp">sem responsável</span>') +
                                  '<span class="im-kmeta">' + i.unidades + ' unid. · ' + pct + '%</span></div>' +
                            '</button>';
                        }).join('') || '<p class="im-kvazio">Nenhuma.</p>') + '</div></section>';
                }).join('') + '</div>' +
                (lista.length ? '' : '<p class="vazio">Ainda não há implantações vindas de contratos. Elas aparecem aqui assim que a gestão aprova um contrato.</p>');
            }).catch(function (e) { box.innerHTML = '<p class="vazio">' + esc(e.message || String(e)) + '</p>'; });
        };
        box.addEventListener('click', function (e) {
            var c = e.target.closest('.ip-com-card'); if (!c) return;
            Atendimento.modal('<h2>' + esc(c.dataset.cliente) + '</h2><p class="tag">Checklist e comentários da implantação. O que você comentar aqui chega para o time de Implantação.</p><div id="ipComAcomp"></div>', true);
            var alvo = document.getElementById('ipComAcomp');
            ContratosReal.iniciar().then(function () { ContratosDados = ContratosReal; ContratosDados.definirUsuario(p); })
                .catch(function () {})
                .then(function () { Contratos.carregarAcompanhamento(Number(c.dataset.contrato), alvo); });
        });
        carregar();
        // Atualiza sozinho quando a implantação muda (checklist, etapa, comentários)
        if (this._canalCom) { try { Auth.cliente().removeChannel(this._canalCom); } catch (e2) {} }
        var t;
        try {
            this._canalCom = Auth.cliente().channel('impl-comercial')
                .on('postgres_changes', { event: '*', schema: 'public', table: 'implantacao_comentarios' }, function () { clearTimeout(t); t = setTimeout(function () { if (document.body.contains(box)) carregar(); }, 500); })
                .subscribe();
        } catch (e3) {}
    },

    abrir: function (el) {
        var self = this, p = Auth.perfil(), esc = Docs.esc.bind(Docs);
        if (!ImplantacaoPagina.temAcesso(p) && ['comercial', 'gestor_comercial', 'financeiro'].indexOf(p.papel) >= 0) return this.abrirComercial(el, p);
        if (!ImplantacaoPagina.temAcesso(p)) {
            el.innerHTML = '<div class="ct-sem"><h1>Implantação</h1><p class="vazio">As implantações são da equipe de Implantação. Se você precisa de acesso, fale com o administrador.</p></div>';
            return;
        }
        if (typeof Implantacoes === 'undefined') {
            el.innerHTML = '<div class="ct-sem"><h1>Implantação</h1><p class="vazio">Falta o arquivo <code>js/implantacoes.js</code> no site (e a linha dele no <code>index.html</code>).</p></div>';
            return;
        }
        var ini = p.nome.split(/\s+/).map(function (x) { return x[0]; }).join('').slice(0, 2).toUpperCase();
        el.innerHTML =
            '<div class="ip">' +
              '<header class="ct-topo ip-topo"><h1>Implantação</h1><span class="ip-resumo" id="ipResumo"></span><span class="ct-espaco"></span>' +
                '<a class="btn sec ip-link" href="#/atendimento">Atendimento</a>' +
                '<button type="button" class="sec" id="ipSair">Sair</button></header>' +
              '<div class="im-vista" id="ipVista"></div>' +
            '</div>';
        el.querySelector('#ipSair').onclick = function () { Auth.sair().then(function () { self.render(el); }); };
        // Responsáveis possíveis: só quem tem acesso à implantação (16_acesso_implantacao.sql); sem ele, a equipe do setor
        Auth.cliente().rpc('implantadores').then(function (r) {
            if (!r.error) { self.colegas = r.data || []; return; }
            return Equipe.colegas().then(function (l) { self.colegas = l || []; });
        }).catch(function () {});
        Implantacoes.abrir(el.querySelector('#ipVista'), {
            colegas: function () { return self.colegas; },
            aviso: function (t) { Atendimento.aviso(t); },
            modal: function (html, largo) { Atendimento.modal(html, largo); }
        });
        ImplantacaoAviso.iniciar();
    }
};

var ImplantacaoAviso = (function () {
    var canal = null, ligado = false, novas = 0, meuNome = null;

    function desenhar() {
        var a = document.querySelector('#menu a[href="#/implantacao"]'); if (!a) return;
        var s = a.querySelector('.menu-badge');
        if (!s) { s = document.createElement('span'); s.className = 'menu-badge'; a.appendChild(s); }
        s.textContent = novas > 99 ? '99+' : String(novas);
        s.hidden = !novas;
        a.title = novas ? novas + ' implantação(ões) nova(s), ainda não iniciada(s)' : '';
        var g = a.closest('.menu-grupo'), sm = g && document.querySelector('#menu .rail-item[data-rail="' + g.dataset.grupo + '"]');
        if (sm) {
            var sb = sm.querySelector('.menu-badge');
            if (!sb) { sb = document.createElement('span'); sb.className = 'menu-badge'; sm.appendChild(sb); }
            sb.textContent = s.textContent; sb.hidden = !novas; sm.title = a.title;
        }
        document.dispatchEvent(new CustomEvent('implantacoes-novas', { detail: novas }));
        var r = document.getElementById('ipResumo');
        if (r) r.textContent = novas ? novas + ' nova' + (novas > 1 ? 's' : '') + ' aguardando início' : '';
    }
    async function contar() {
        try {
            var r = await Auth.cliente().from('implantacoes').select('id', { count: 'exact', head: true }).eq('status', 'planejada');
            if (!r.error) { novas = r.count || 0; desenhar(); }
        } catch (e) {}
    }
    function parar() {
        if (canal) { try { Auth.cliente().removeChannel(canal); } catch (e) {} canal = null; }
        ligado = false; novas = 0; desenhar();
    }
    async function iniciar() {
        if (!(window.CONFIG && typeof Auth !== 'undefined' && Auth.configurado())) return;
        var st; try { st = await Auth.estado(); } catch (e) { return; }
        var p = Auth.perfil();
        if (st !== 'ok' || !ImplantacaoPagina.temAcesso(p)) { parar(); return; }
        if (ligado) { contar(); return; }
        ligado = true; meuNome = p.nome;
        await contar();
        try {
            canal = Auth.cliente().channel('implantacao-aviso')
                .on('postgres_changes', { event: '*', schema: 'public', table: 'implantacoes' }, function (ev) {
                    contar();
                    var n = ev.eventType === 'INSERT' && ev.new;
                    if (!n || n.criado_por === meuNome) return;          // quem criou não precisa ser avisado
                    if (typeof AtendimentoSom !== 'undefined') AtendimentoSom.tocar('novo');
                    Atendimento.aviso('🏗 Nova implantação: ' + (n.cliente || 'cliente') + (n.contrato_id ? ' (contrato aprovado pelo comercial)' : '') + '. Veja em Implantação, no menu.');
                }).subscribe();
        } catch (e) { console.warn('Aviso de implantações:', e.message); }
    }
    return { iniciar: iniciar, parar: parar, contar: contar };
})();

// Liga o aviso assim que o site abre (e a cada login/logout)
(function () {
    if (typeof Auth === 'undefined') return;
    Auth.aoMudar(function () { ImplantacaoAviso.iniciar(); });
    setTimeout(function () { ImplantacaoAviso.iniciar(); }, 0);
})();