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

    abrir: function (el) {
        var self = this, p = Auth.perfil(), esc = Docs.esc.bind(Docs);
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