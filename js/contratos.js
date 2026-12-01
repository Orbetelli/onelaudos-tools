// Storages do PACS: vem embutido aqui também, para não depender do js/storages.js
// ============================================================
// Storages do PACS (URL) — usado no contrato (comercial) e na implantação
// Um cliente pode ter vários storages; cada unidade usa um; várias unidades
// podem usar o mesmo. Banco: supabase/23_storages_pacs.sql
// ============================================================
var StoragesPacs = window.StoragesPacs || (function () {
    'use strict';
    var esc = function (s) { return Docs.esc(s == null ? '' : String(s)); };
    var linkSeguro = function (u) { u = String(u || '').trim(); if (u && !/^https?:\/\//i.test(u)) u = 'https://' + u; return /^https?:\/\/[^\s"'<>]+$/i.test(u) ? u : ''; };

    // Lista só de leitura: [{ nome, url, unidades: ['Matriz', ...] }]
    function listaHtml(lista, vazio) {
        if (!lista || !lista.length) return '<p class="tag">' + (vazio || 'Nenhum storage informado.') + '</p>';
        return '<ul class="st-lista">' + lista.map(function (s) {
            var href = linkSeguro(s.url);
            return '<li><b>' + esc(s.nome) + '</b> ' +
                (href ? '<a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + esc(s.url) + '</a>' : '<span>' + esc(s.url) + '</span>') +
                (s.unidades && s.unidades.length ? '<span class="tag"> · ' + esc(s.unidades.join(', ')) + '</span>' : '<span class="tag"> · sem unidade ligada</span>') + '</li>';
        }).join('') + '</ul>';
    }

    // Editor: box recebe a tela; devolve { dados(), definirUnidades(lista) }
    // unidades: [{ id, nome }] (as que aparecem para marcar); storages: [{ id, nome, url, unidades: [ids] }]
    function editor(box, unidades, storages) {
        var lista = (storages || []).map(function (s) { return { id: s.id, nome: s.nome, url: s.url, unidades: (s.unidades || []).slice() }; });
        var apagar = [];
        // Um storage só: as unidades marcadas no contrato vão para ele sem precisar marcar
        function autoLigar(ids) {
            if (lista.length !== 1) return;
            ids.forEach(function (id) { if (!lista.some(function (o) { return o.unidades.indexOf(id) >= 0; })) lista[0].unidades.push(id); });
        }
        if (!lista.length) lista.push({ nome: 'Storage 1', url: '', unidades: [] });
        autoLigar(unidades.map(function (u) { return u.id; }));
        function desenhar() {
            box.innerHTML = (lista.length ? lista.map(function (s, i) {
                return '<div class="st-item" data-i="' + i + '">' +
                    '<div class="st-campos"><label>Nome<input type="text" data-c="nome" value="' + esc(s.nome || '') + '" placeholder="Ex.: Storage Matriz"></label>' +
                    '<label class="st-url">URL do PACS<input type="text" data-c="url" value="' + esc(s.url || '') + '" placeholder="https://pacs.cliente.com.br" inputmode="url"></label>' +
                    '<button type="button" class="at-link st-tirar" data-tirar="' + i + '" title="Remover storage" aria-label="Remover storage">✕</button></div>' +
                    (unidades.length ? '<div class="st-unidades"><span class="tag">Unidades que usam este storage:</span>' + unidades.map(function (u) {
                        return '<label class="pw-check"><input type="checkbox" data-un="' + u.id + '"' + (s.unidades.indexOf(u.id) >= 0 ? ' checked' : '') + '> ' + esc(u.nome) + '</label>';
                    }).join('') + '</div>' : '<p class="tag">Marque as unidades do contrato para ligar cada uma a um storage.</p>') +
                '</div>';
            }).join('') : '<p class="tag">Nenhum storage. Use "+ Storage" para informar a URL do PACS.</p>') +
            '<button type="button" class="sec st-add">+ Storage</button>';
            box.querySelectorAll('.st-item').forEach(function (it) {
                var s = lista[Number(it.dataset.i)];
                it.querySelectorAll('input[data-c]').forEach(function (inp) { inp.oninput = function () { s[inp.dataset.c] = inp.value; }; });
                it.querySelectorAll('input[data-un]').forEach(function (cb) {
                    cb.onchange = function () {
                        var id = Number(cb.dataset.un);
                        // cada unidade usa um storage só: tira das outras
                        lista.forEach(function (o) { o.unidades = o.unidades.filter(function (x) { return x !== id; }); });
                        if (cb.checked) s.unidades.push(id);
                        desenhar();
                    };
                });
            });
            box.querySelectorAll('[data-tirar]').forEach(function (b) {
                b.onclick = function () { var s = lista.splice(Number(b.dataset.tirar), 1)[0]; if (s && s.id) apagar.push(s.id); desenhar(); };
            });
            box.querySelector('.st-add').onclick = function () {
                lista.push({ nome: 'Storage ' + (lista.length + 1), url: '', unidades: lista.length ? [] : unidades.map(function (u) { return u.id; }) });
                desenhar();
                var ins = box.querySelectorAll('input[data-c=url]'); if (ins.length) ins[ins.length - 1].focus();
            };
        }
        desenhar();
        return {
            definirUnidades: function (l) {
                var antes = unidades.map(function (u) { return u.id; });
                unidades = l || [];
                var ids = unidades.map(function (u) { return u.id; });
                lista.forEach(function (s) { s.unidades = s.unidades.filter(function (x) { return ids.indexOf(x) >= 0; }); });
                autoLigar(ids.filter(function (x) { return antes.indexOf(x) < 0; }));
                desenhar();
            },
            // Storages já cadastrados do cliente: completa o que estiver vazio e mantém o que foi digitado
            carregar: function (doCliente) {
                var digitados = lista.filter(function (s) { return !s.id && String(s.url || '').trim(); });
                var urls = (doCliente || []).map(function (s) { return linkSeguro(s.url); });
                lista = (doCliente || []).map(function (s) { return { id: s.id, nome: s.nome, url: s.url, unidades: (s.unidades || []).slice() }; })
                    .concat(digitados.filter(function (s) { return urls.indexOf(linkSeguro(s.url)) < 0; }));
                if (!lista.length) lista.push({ nome: 'Storage 1', url: '', unidades: [] });
                autoLigar(unidades.map(function (u) { return u.id; }));
                desenhar();
                return (doCliente || []).length;
            },
            mudou: function () { return apagar.length > 0 || lista.some(function (s) { return String(s.url || '').trim(); }); },
            erro: function () {
                for (var i = 0; i < lista.length; i++) {
                    var s = lista[i];
                    if (!String(s.url || '').trim()) continue;        // sem URL = não informado
                    if (!linkSeguro(s.url)) return 'URL do PACS inválida: ' + s.url;
                }
                return '';
            },
            dados: function () {
                return { storages: lista.filter(function (s) { return String(s.url || '').trim(); })
                                        .map(function (s) { return { id: s.id || null, nome: s.nome, url: s.url, unidades: s.unidades }; }),
                         apagar: apagar.concat(lista.filter(function (s) { return s.id && !String(s.url || '').trim(); }).map(function (s) { return s.id; })),
                         escopo: unidades.map(function (u) { return u.id; }) };
            }
        };
    }

    return { listaHtml: listaHtml, editor: editor, linkSeguro: linkSeguro };
})();
window.StoragesPacs = StoragesPacs;

// ============================================================
// CONTRATOS — painel do comercial / financeiro  (rota #/contratos)
// Login: o mesmo do Atendimento. Acesso: papel comercial, financeiro ou admin.
// Fluxo: Proposta → Com o cliente → Cliente aceitou (aguardando aprovação) → Aprovada (ativo)
//        → Implantação criada sozinha para o time de Implantação (13_contratos_implantacao.sql)
//   comercial        → monta a proposta, envia ao cliente, registra o aceite
//   gestor_comercial → aprova ou recusa; encerra, reativa e edita contrato ativo
//   financeiro       → vê tudo; edita contrato ativo, encerra e reativa
// Dados: js/contratos-dados.js (ContratosReal / ContratosDemo)
// ============================================================
var Contratos = {
    aba: 'contratos',
    filtro: { busca: '', status: '', ordem: 'recentes', pagina: 1, porPagina: 50 },
    filtroCli: { busca: '', pagina: 1, porPagina: 50 },
    STATUS: { rascunho: 'Proposta', enviada: 'Com o cliente', aguardando: 'Aguardando aprovação', ativo: 'Ativo',
              recusado: 'Recusada pela gestão', perdida: 'Perdida', encerrado: 'Encerrado' },
    MODALIDADES: ['RX', 'TC', 'RM', 'US', 'MG', 'DO', 'ECG', 'EEG'],
    REAJUSTES: ['IPCA', 'IGP-M', 'INPC', 'Sem reajuste', 'Outro'],
    PAGAMENTOS: ['Boleto', 'PIX', 'Transferência', 'Cartão', 'Outro'],
    SISTEMAS: ['Tasy', 'MV Soul', 'Pixeon', 'Philips', 'Wareline', 'Smart', 'Benner', 'Medical Systems', 'Feegow', 'iClinic'],

    // "Router · Worklist + integração (Tasy)"
    produtosTxt: function (k) {
        var p = k.produtos || [], l = [];
        if (p.indexOf('router') >= 0) l.push('Router');
        if (p.indexOf('integracao') >= 0) l.push('Worklist + integração' + (k.integracao_sistema ? ' (' + k.integracao_sistema + ')' : ''));
        else if (p.indexOf('worklist') >= 0) l.push('Worklist');
        return l.join(' · ');
    },

    // ---------- Entrada ----------
    render: function (el) {
        var self = this;
        this.el = el;
        if (!this.ouvindoAuth) {
            this.ouvindoAuth = true;
            Auth.aoMudar(function () { if (location.hash.indexOf('#/contratos') === 0) self.render(app); });
        }
        el.innerHTML = '<p class="vazio">Carregando...</p>';
        var ctx = { marca: 'Contratos', render: function (e) { self.render(e); } };
        Auth.estado().then(function (st) {
            if (location.hash.indexOf('#/contratos') !== 0) return;
            if (st === 'deslogado') return Atendimento.telaLogin.call(ctx, el);
            if (st === 'trocar-senha' || st === 'nova-senha') return Atendimento.telaSenha.call(ctx, el, st);
            self.abrir(el, st === 'demo');
        }).catch(function (e) { Atendimento.telaLogin.call(ctx, el, e.message); });
    },

    abrir: function (el, demo) {
        var self = this, p = Auth.perfil();
        this.demo = demo;
        this.papel = demo ? 'admin' : (p && p.papel);
        if (!demo && ['admin', 'gestor_comercial', 'financeiro', 'comercial'].indexOf(this.papel) < 0) {
            el.innerHTML = '<div class="ct-sem"><h1>Contratos</h1><p class="vazio">Seu usuário não tem acesso ao painel de contratos. ' +
                'Ele é do comercial e do financeiro. Se precisar, fale com o administrador.</p><button type="button" class="sec" id="ctSair">Sair</button></div>';
            el.querySelector('#ctSair').onclick = function () { Auth.sair().then(function () { self.render(el); }); };
            return;
        }
        this.podeAprovar = this.papel === 'admin' || this.papel === 'gestor_comercial';
        this.podeGerir = this.podeAprovar || this.papel === 'financeiro';
        if (demo) { ContratosDados = ContratosDemo; this.motivoExemplo = null; this.montar(el); return; }
        el.innerHTML = '<p class="vazio">Carregando contratos...</p>';
        ContratosReal.iniciar().then(function () {
            ContratosDados = ContratosReal; self.motivoExemplo = null;
        }).catch(function (e) {
            ContratosDados = ContratosDemo; self.motivoExemplo = e.message;
        }).then(function () {
            ContratosDados.definirUsuario(p);
            if (location.hash.indexOf('#/contratos') === 0) self.montar(el);
        });
    },

    montar: function (el) {
        var self = this, esc = Docs.esc.bind(Docs), p = Auth.perfil();
        var nome = p ? p.nome : 'Demonstração';
        var rotPapel = { admin: 'Admin', gestor_comercial: 'Gestão comercial', financeiro: 'Financeiro', comercial: 'Comercial' }[this.papel] || '';
        el.innerHTML =
            '<div class="ct">' +
            '<header class="ct-topo">' +
              '<h1>Contratos</h1>' +
              (this.demo ? '<span class="at-demo" title="' + esc(Auth.motivoDemo()) + '">Demonstração</span>' : '') +
              (this.motivoExemplo ? '<span class="at-demo" title="' + esc(this.motivoExemplo) + '">Dados de exemplo</span>' : '') +
              '<nav class="ct-abas">' +
                '<button type="button" data-aba="contratos">Contratos</button>' +
                '<button type="button" data-aba="clientes">Clientes</button>' +
                '<button type="button" data-aba="aprovacoes">Aprovações <span class="ct-conta" id="ctContaAprov"></span></button>' +
                '<button type="button" data-aba="importar">Importar</button>' +
              '</nav>' +
              '<span class="ct-espaco"></span>' +
              '<button type="button" id="ctNovo"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg> Nova proposta</button>' +
              (rotPapel ? '<span class="at-papel">' + rotPapel + '</span>' : '') +
              (this.demo ? '' : '<button type="button" class="sec" id="ctSair">Sair</button>') +
            '</header>' +
            '<div class="ct-corpo" id="ctCorpo"></div>' +
            '</div>';
        el.querySelectorAll('.ct-abas button').forEach(function (b) { b.onclick = function () { self.irPara(b.dataset.aba); }; });
        el.querySelector('#ctNovo').onclick = function () { self.formContrato(null); };
        var sair = el.querySelector('#ctSair');
        if (sair) sair.onclick = function () { Auth.sair().then(function () { self.render(el); }); };
        this.irPara(this.aba);
    },

    irPara: function (aba, extra) {
        this.aba = aba;
        document.querySelectorAll('.ct-abas button').forEach(function (b) { b.classList.toggle('ativo', b.dataset.aba === aba); });
        this.atualizarContaAprov();
        var corpo = document.getElementById('ctCorpo'); if (!corpo) return;
        if (aba === 'contratos') this.telaContratos(corpo);
        else if (aba === 'clientes') this.telaClientes(corpo);
        else if (aba === 'aprovacoes') this.telaAprovacoes(corpo);
        else if (aba === 'importar') CtImportar.tela(corpo, this, extra);
    },
    atualizarContaAprov: function () {
        ContratosDados.resumo().then(function (r) {
            var b = document.getElementById('ctContaAprov'); if (b) b.textContent = r.aguardando ? r.aguardando : '';
        }).catch(function () {});
    },
    aviso: function (t, tipo) {
        var a = document.createElement('div'); a.className = 'at-toast' + (tipo === 'erro' ? ' at-toast-erro' : ''); a.textContent = t;
        document.body.appendChild(a); setTimeout(function () { a.remove(); }, tipo === 'erro' ? 6000 : 3500);
    },
    erro: function (e) { this.aviso(e && e.message ? e.message : String(e), 'erro'); },
    selo: function (st, fim) {
        var cls = 'ct-st ct-st-' + st, txt = this.STATUS[st] || st;
        if (st === 'ativo' && fim) {
            if (fim < CtUtil.hoje()) { cls += ' ct-st-vencido'; txt = 'Vencido'; }
            else if (fim <= CtUtil.maisDias(60)) { cls += ' ct-st-vencendo'; txt = 'Vence em breve'; }
        }
        return '<span class="' + cls + '">' + txt + '</span>';
    },
    paginacao: function (total, f) {
        var pp = f.porPagina, de = total ? (f.pagina - 1) * pp + 1 : 0, ate = Math.min(total, f.pagina * pp);
        return '<div class="ct-pag"><span>' + de + '–' + ate + ' de ' + total.toLocaleString('pt-BR') + '</span>' +
            '<button type="button" class="sec" data-pag="-1"' + (f.pagina <= 1 ? ' disabled' : '') + '>‹</button>' +
            '<button type="button" class="sec" data-pag="1"' + (ate >= total ? ' disabled' : '') + '>›</button></div>';
    },
    modal: function (html, largo) {
        var fundo = document.createElement('div');
        fundo.className = 'at-modal-fundo';
        fundo.innerHTML = '<div class="at-modal ct-modal' + (largo ? ' ct-modal-largo' : '') + '" role="dialog" aria-modal="true">' +
            '<button type="button" class="sec at-modal-x" aria-label="Fechar">✕</button>' + html + '</div>';
        var fechar = function () { fundo.remove(); document.removeEventListener('keydown', tecla); };
        var tecla = function (e) { if (e.key === 'Escape') fechar(); };
        fundo.addEventListener('mousedown', function (e) { if (e.target === fundo) fechar(); });
        // Campos de valor: ao sair, completa os centavos ("10" → "10,00")
        fundo.addEventListener('focusout', function (e) {
            var t = e.target; if (!t.classList || !t.classList.contains('ct-reais') || !t.value.trim()) return;
            var novo = CtUtil.reaisCampo(t.value);
            if (novo !== t.value) { t.value = novo; t.dispatchEvent(new Event('input', { bubbles: true })); }
        });
        fundo.querySelector('.at-modal-x').onclick = fechar;
        document.addEventListener('keydown', tecla);
        document.body.appendChild(fundo);
        fundo.fechar = fechar;
        return fundo;
    },
    pedirTexto: function (titulo, texto, obrigatorio) {
        var self = this;
        return new Promise(function (ok) {
            var m = self.modal('<h2>' + Docs.esc(titulo) + '</h2><p class="tag">' + Docs.esc(texto) + '</p><textarea id="ctMotivo" rows="3"></textarea>' +
                '<div class="ct-acoes-form"><button type="button" class="sec" id="ctCanc">Cancelar</button><button type="button" id="ctOk">Confirmar</button></div>');
            var t = m.querySelector('#ctMotivo'); t.focus();
            m.querySelector('#ctCanc').onclick = function () { m.fechar(); ok(null); };
            m.querySelector('#ctOk').onclick = function () {
                if (obrigatorio && !t.value.trim()) { t.focus(); return; }
                m.fechar(); ok(t.value.trim());
            };
        });
    },

    // ============================================================
    // Aba CONTRATOS
    // ============================================================
    telaContratos: function (corpo) {
        var self = this, f = this.filtro, esc = Docs.esc.bind(Docs);
        corpo.innerHTML =
            '<div class="ct-kpis" id="ctKpis"></div>' +
            '<div class="ct-filtros">' +
              '<input type="search" id="ctBusca" placeholder="Buscar por cliente, nº do contrato ou CNPJ" value="' + esc(f.busca) + '">' +
              '<select id="ctStatus">' +
                [['', 'Todos os status'], ['rascunho', 'Propostas em elaboração'], ['enviada', 'Com o cliente'], ['aguardando', 'Aguardando aprovação'],
                 ['ativo', 'Ativos'], ['vencendo', 'Vencendo em 60 dias'], ['vencidos', 'Vencidos (ainda ativos)'],
                 ['recusado', 'Recusadas pela gestão'], ['perdida', 'Perdidas'], ['encerrado', 'Encerrados']]
                .map(function (o) { return '<option value="' + o[0] + '"' + (f.status === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') +
              '</select>' +
              '<select id="ctOrdem">' +
                [['recentes', 'Mais recentes'], ['cliente', 'Cliente (A–Z)'], ['vencimento', 'Vencimento'], ['valor', 'Maior mínimo mensal']]
                .map(function (o) { return '<option value="' + o[0] + '"' + (f.ordem === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') +
              '</select>' +
            '</div>' +
            '<div id="ctLista"><p class="vazio">Carregando...</p></div>';
        ContratosDados.resumo().then(function (r) { self.desenharKpis(r); }).catch(function (e) { self.erro(e); });
        var t;
        corpo.querySelector('#ctBusca').oninput = function (e) { clearTimeout(t); t = setTimeout(function () { f.busca = e.target.value; f.pagina = 1; self.carregarContratos(); }, 300); };
        corpo.querySelector('#ctStatus').onchange = function (e) { f.status = e.target.value; f.pagina = 1; self.carregarContratos(); };
        corpo.querySelector('#ctOrdem').onchange = function (e) { f.ordem = e.target.value; f.pagina = 1; self.carregarContratos(); };
        this.carregarContratos();
    },
    desenharKpis: function (r) {
        var box = document.getElementById('ctKpis'); if (!box) return;
        var self = this;
        var kpi = function (rot, val, extra, status) {
            return '<button type="button" class="ct-kpi" data-status="' + (status || '') + '"><span>' + rot + '</span><strong>' + val + '</strong>' + (extra ? '<small>' + extra + '</small>' : '') + '</button>';
        };
        box.innerHTML =
            kpi('Contratos ativos', r.ativos, r.clientes + ' clientes · ' + r.unidades + ' unidades', 'ativo') +
            kpi('Mínimo mensal (ativos)', CtUtil.dinheiro(r.minimo_total), 'soma dos mínimos garantidos', 'ativo') +
            kpi('Aguardando aprovação', r.aguardando, r.enviadas ? r.enviadas + ' proposta' + (r.enviadas > 1 ? 's' : '') + ' com o cliente' : '', 'aguardando') +
            kpi('Vencendo em 60 dias', r.vencendo, r.vencidos ? '<b class="ct-alerta">' + r.vencidos + ' já vencidos</b>' : '', 'vencendo');
        box.querySelectorAll('.ct-kpi').forEach(function (b) {
            b.onclick = function () {
                self.filtro.status = b.dataset.status; self.filtro.pagina = 1;
                var s = document.getElementById('ctStatus'); if (s) s.value = b.dataset.status;
                self.carregarContratos();
            };
        });
    },
    carregarContratos: function () {
        var self = this, f = this.filtro, esc = Docs.esc.bind(Docs), box = document.getElementById('ctLista');
        if (!box) return;
        var pedido = this.pedidoLista = {};
        ContratosDados.listarContratos(f).then(function (r) {
            if (pedido !== self.pedidoLista) return;
            if (!r.total) {
                box.innerHTML = '<p class="vazio">' + (f.busca || f.status ? 'Nenhum contrato com esses filtros.' :
                    'Nenhum contrato ainda. Use <b>+ Nova proposta</b> ou a aba <b>Importar</b> para trazer uma planilha.') + '</p>';
                return;
            }
            box.innerHTML =
                '<div class="ct-tabela-wrap"><table class="ct-tabela"><thead><tr>' +
                  '<th>Cliente</th><th>Nº</th><th>Status</th><th>Vigência</th><th class="num">Mínimo mensal</th><th>Preços por exame</th><th class="num">Unid.</th>' +
                '</tr></thead><tbody>' +
                r.itens.map(function (k) {
                    return '<tr data-id="' + k.id + '" tabindex="0">' +
                        '<td><strong>' + esc(k.cliente_nome) + '</strong>' + (k.cliente_cnpj ? '<small>' + esc(CtUtil.cnpjFmt(k.cliente_cnpj)) + '</small>' : '') + '</td>' +
                        '<td>' + esc(k.numero || '—') + '</td>' +
                        '<td>' + self.selo(k.status, k.fim) + '</td>' +
                        '<td class="ct-nowrap">' + CtUtil.dataFmt(k.inicio) + ' → ' + CtUtil.dataFmt(k.fim) + '</td>' +
                        '<td class="num">' + CtUtil.dinheiro(k.minimo_mensal) + '</td>' +
                        '<td class="ct-precos-resumo" title="' + esc(k.precos_resumo || '') + '">' + esc(k.precos_resumo || '—') + '</td>' +
                        '<td class="num">' + (k.n_unidades || 0) + '</td></tr>';
                }).join('') +
                '</tbody></table></div>' + self.paginacao(r.total, f);
            box.querySelectorAll('tr[data-id]').forEach(function (tr) {
                var abrir = function () { self.verContrato(Number(tr.dataset.id)); };
                tr.onclick = abrir; tr.onkeydown = function (e) { if (e.key === 'Enter') abrir(); };
            });
            box.querySelectorAll('[data-pag]').forEach(function (b) { b.onclick = function () { f.pagina += Number(b.dataset.pag); self.carregarContratos(); }; });
        }).catch(function (e) { box.innerHTML = '<p class="vazio">' + esc(e.message) + '</p>'; });
    },

    // ---------- Detalhe do contrato ----------
    verContrato: function (id) {
        var self = this, esc = Docs.esc.bind(Docs), corpo = document.getElementById('ctCorpo');
        corpo.innerHTML = '<p class="vazio">Carregando contrato...</p>';
        ContratosDados.obterContrato(id).then(function (d) {
            var k = d.contrato, st = k.status, ap = self.podeAprovar, ger = self.podeGerir;
            var podeEditar = ger ? st !== 'encerrado' : ['rascunho', 'enviada', 'recusado', 'perdida', 'aguardando'].indexOf(st) >= 0;
            var acoes = [];
            if (podeEditar) acoes.push('<button type="button" class="sec" data-acao="editar">✏️ Editar</button>');
            if (st === 'rascunho' || st === 'recusado') acoes.push('<button type="button" class="sec" data-acao="enviar_cliente">📤 Enviar proposta ao cliente</button>');
            if (st === 'rascunho' || st === 'recusado' || st === 'enviada') acoes.push('<button type="button" data-acao="enviar">✓ Cliente aceitou: enviar para aprovação</button>');
            if (st === 'enviada') acoes.push('<button type="button" class="sec" data-acao="cliente_recusou">Cliente recusou</button>');
            if (st === 'perdida') acoes.push('<button type="button" class="sec" data-acao="reabrir">Reabrir proposta</button>');
            if (ap && st === 'aguardando') acoes.push('<button type="button" class="ct-btn-ok" data-acao="aprovar">✓ Aprovar</button><button type="button" class="del-btn" data-acao="recusar">Recusar</button>');
            if (ger && st === 'ativo') acoes.push('<button type="button" class="sec" data-acao="encerrar">Encerrar contrato</button>');
            if (ger && st === 'encerrado') acoes.push('<button type="button" class="sec" data-acao="reativar">Reativar</button>');
            if (st === 'rascunho' || st === 'recusado' || st === 'perdida' || ap) acoes.push('<button type="button" class="ct-btn-apagar" data-acao="apagar" title="Apagar de vez (para contrato criado por engano)">🗑 Apagar</button>');
            var info = function (rot, val) { return '<div><span>' + rot + '</span><b>' + val + '</b></div>'; };
            corpo.innerHTML =
                '<div class="ct-detalhe">' +
                '<button type="button" class="at-link ct-voltar" id="ctVoltar">← Voltar</button>' +
                '<div class="ct-det-topo"><div><h2>' + esc(k.cliente_nome) + (k.numero ? ' <small>· ' + esc(k.numero) + '</small>' : '') + '</h2>' +
                  '<div class="ct-det-sub">' + self.selo(st, k.fim) + (k.cliente_cnpj ? ' <span class="tag">CNPJ ' + esc(CtUtil.cnpjFmt(k.cliente_cnpj)) + '</span>' : '') +
                  ' <button type="button" class="at-link" id="ctVerCliente">ver cliente</button></div></div>' +
                  '<div class="ct-det-acoes">' + acoes.join('') + '</div></div>' +
                self.etapasHtml(st, d.implantacao) +
                (st === 'recusado' && k.motivo_recusa ? '<div class="ct-recusa"><b>Recusada pela gestão comercial:</b> ' + esc(k.motivo_recusa) + '</div>' : '') +
                (st === 'perdida' ? '<div class="ct-recusa"><b>O cliente recusou a proposta.</b>' + (k.motivo_recusa ? ' ' + esc(k.motivo_recusa) : '') + '</div>' : '') +
                (st === 'aguardando' && !ap ? '<div class="ct-info">O cliente aceitou. Aguardando a gestão comercial aprovar.</div>' : '') +
                self.implantacaoHtml(st, d.implantacao) +
                '<div class="ct-grid">' +
                  '<section class="ct-card"><h3>Condições</h3>' +
                    '<div class="ct-produtos">' + (self.produtosTxt(k) ? self.produtosTxt(k).split(' · ').map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') : '<span class="tag">Produtos não informados</span>') + '</div>' +
                    '<div class="ct-info-grid">' +
                    info('Vigência', CtUtil.dataFmt(k.inicio) + ' → ' + CtUtil.dataFmt(k.fim)) +
                    info('Mínimo mensal', CtUtil.dinheiro(k.minimo_mensal)) +
                    info('Vencimento', k.dia_vencimento ? 'dia ' + k.dia_vencimento : '—') +
                    info('Reajuste', esc(k.reajuste || '—')) +
                    info('Pagamento', esc(k.forma_pagamento || '—')) +
                    info('Criado por', esc(k.criado_por_nome || '—')) +
                    info('Aprovado por', esc(k.aprovado_por_nome || '—')) +
                  '</div>' + (k.obs ? '<p class="ct-obs">' + esc(k.obs) + '</p>' : '') + '</section>' +
                  '<section class="ct-card"><h3>Preços por exame</h3>' +
                    (d.precos.length ? '<table class="ct-mini"><thead><tr><th>Modalidade</th><th class="num">Valor</th><th class="num">Urgência</th></tr></thead><tbody>' +
                      d.precos.map(function (p) {
                          return '<tr><td><b>' + esc(p.modalidade) + '</b>' + (p.descricao ? ' <span class="tag">' + esc(p.descricao) + '</span>' : '') + '</td>' +
                                 '<td class="num">' + CtUtil.dinheiro(p.valor) + '</td><td class="num">' + (p.valor_urgencia != null ? CtUtil.dinheiro(p.valor_urgencia) : '—') + '</td></tr>';
                      }).join('') + '</tbody></table>' : '<p class="tag">Nenhum preço cadastrado.</p>') +
                  '</section>' +
                  '<section class="ct-card"><h3>Unidades atendidas (' + d.unidades.length + ')</h3>' +
                    (d.unidades.length ? '<ul class="ct-unidades">' + d.unidades.map(function (u) {
                        return '<li><b>' + esc(u.nome) + '</b>' + ([u.cidade, u.uf].filter(Boolean).length ? ' <span class="tag">' + esc([u.cidade, u.uf].filter(Boolean).join('/')) + '</span>' : '') + '</li>';
                    }).join('') + '</ul>' : '<p class="tag">Nenhuma unidade ligada.</p>') + '</section>' +
                  '<section class="ct-card"><h3>Armazenamento</h3>' +
                    '<p class="ct-arm">' + (self.armazenamentoTxt(k) ? esc(self.armazenamentoTxt(k)) : '<span class="tag">Armazenamento não informado.</span>') + '</p>' +
                    '<h4 class="ct-sub">Storages (URL do PACS)</h4><div id="ctStorages"><p class="tag">Carregando…</p></div></section>' +
                  '<section class="ct-card"><h3>Anexos</h3><div id="ctAnexos"><p class="tag">Carregando...</p></div>' +
                    '<label class="btn sec ct-anexar">📎 Anexar PDF do contrato<input type="file" id="ctArquivo" accept=".pdf,.png,.jpg,.jpeg" hidden></label></section>' +
                '</div>' +
                '<section class="ct-card"><h3>Histórico</h3>' + self.historicoHtml(d.historico) + '</section>' +
                '</div>';
            corpo.querySelector('#ctVoltar').onclick = function () { if (self.aba === 'clientes' && self.clienteAberto) self.verCliente(self.clienteAberto); else self.irPara(self.aba); };
            corpo.querySelector('#ctVerCliente').onclick = function () { self.aba = 'clientes'; document.querySelectorAll('.ct-abas button').forEach(function (b) { b.classList.toggle('ativo', b.dataset.aba === 'clientes'); }); self.verCliente(k.cliente_id); };
            corpo.querySelectorAll('[data-acao]').forEach(function (b) { b.onclick = function () { self.acaoContrato(k, b.dataset.acao, d); }; });
            var ab = corpo.querySelector('#ctAcompBtn');
            if (ab) ab.onclick = function () {
                var box = corpo.querySelector('#ctAcomp'); box.hidden = !box.hidden;
                ab.textContent = box.hidden ? 'Ver acompanhamento' : 'Esconder acompanhamento';
                if (!box.hidden) self.carregarAcompanhamento(k.id, box);
            };
            corpo.querySelector('#ctArquivo').onchange = function (e) {
                var f = e.target.files[0]; if (!f) return;
                ContratosDados.enviarAnexo(k.id, f).then(function () { self.aviso('Anexo enviado.'); self.carregarAnexos(k.id); }).catch(function (e2) { self.erro(e2); });
                e.target.value = '';
            };
            self.carregarAnexos(k.id);
            self.carregarStorages(k);
        }).catch(function (e) { corpo.innerHTML = '<p class="vazio">' + esc(e.message) + '</p>'; });
    },
    // Linha do tempo do fluxo comercial → implantação
    etapasHtml: function (st, impl) {
        if (st === 'perdida' || st === 'encerrado') return '';
        var etapas = ['Proposta', 'Com o cliente', 'Cliente aceitou', 'Aprovada', 'Implantação', 'Implantado'];
        var atual = { rascunho: 0, recusado: 0, enviada: 1, aguardando: 2, ativo: 3 }[st];
        if (st === 'ativo' && impl) atual = impl.status === 'concluida' ? 5 : 4;
        if (atual === undefined) return '';
        return '<ol class="ct-etapas">' + etapas.map(function (e, i) {
            return '<li class="' + (i < atual ? 'feita' : i === atual ? 'atual' : '') + '">' + e + '</li>';
        }).join('') + '</ol>';
    },
    armazenamentoTxt: function (k) {
        var t = { padrao: 'Padrão', acordado: 'Acordado' }[k.armazenamento] || '';
        var det = [k.armazenamento_capacidade, k.armazenamento_guarda ? 'guarda de ' + k.armazenamento_guarda : ''].filter(Boolean).join(' · ');
        return [t, det, k.armazenamento_obs].filter(Boolean).join(' · ');
    },
    implantacaoHtml: function (st, impl) {
        var IM = { planejada: 'Planejada', andamento: 'Em andamento', pausada: 'Pausada', concluida: 'Concluída' };
        if (!impl) return st === 'ativo' ? '<div class="ct-info">Aprovado. A implantação é criada para o time de Implantação quando o <code>13_contratos_implantacao.sql</code> estiver instalado.</div>' : '';
        var esc = Docs.esc.bind(Docs), pend = impl.pendencia;
        return '<div class="ct-impl-box"><div class="ct-impl"><div><b>Implantação: ' + (IM[impl.status] || impl.status) + '</b>' +
            '<span class="tag">' + impl.feitos + ' de ' + impl.itens + ' etapas · ' + (impl.responsavel ? 'responsável: ' + esc(impl.responsavel) : 'ainda sem responsável') + '</span></div>' +
            '<div class="im-barra"><i style="width:' + (impl.pct || 0) + '%"></i></div><strong>' + (impl.pct || 0) + '%</strong>' +
            '<button type="button" class="sec" id="ctAcompBtn">Ver acompanhamento</button></div>' +
            (pend ? '<div class="im-pend"><b>⏳ Parada:</b> ' + esc(pend.texto) + ' <span class="tag">' + esc(CtUtil.quando(pend.desde)) + ' · ' + esc(pend.autor || '') + '</span></div>' : '') +
            '<div id="ctAcomp" hidden></div></div>';
    },

    // Checklist (só leitura) + comentários da implantação, vistos pelo comercial
    carregarAcompanhamento: function (contratoId, box) {
        var self = this, esc = Docs.esc.bind(Docs);
        box.innerHTML = '<p class="tag">Carregando…</p>';
        ContratosDados.acompanhamento(contratoId).then(function (a) {
            if (!a) { box.innerHTML = '<p class="tag">Sem implantação.</p>'; return; }
            var un = (a.unidades || []).map(function (u) {
                var f = u.itens.filter(function (x) { return x.feito; }).length;
                return '<div class="ct-ac-un"><div class="ct-ac-un-topo"><b>' + esc(u.nome) + '</b><span class="tag">' + f + '/' + u.itens.length + '</span></div><ul>' +
                    u.itens.map(function (it) {
                        return '<li class="' + (it.feito ? 'feito' : '') + '">' + (it.feito ? '✓' : '○') + ' ' + esc(it.titulo) +
                               (it.feito ? ' <span class="tag">' + esc(it.feito_por || '') + (it.feito_em ? ' · ' + new Date(it.feito_em).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '') + '</span>' : '') + '</li>';
                    }).join('') + '</ul></div>';
            }).join('');
            var coms = (a.comentarios || []).map(function (c) {
                var tipo = c.tipo === 'pendencia' ? '<span class="im-tipo im-tipo-pend">⏳ Pendência</span>' : c.tipo === 'resolvido' ? '<span class="im-tipo im-tipo-ok">✅ Resolvido</span>' : '';
                return '<li class="im-coment im-area-' + c.area + '"><div><b>' + esc(c.autor) + '</b> <span class="im-area">' + (c.area === 'comercial' ? 'Comercial' : 'Implantação') + '</span> ' + tipo +
                       ' <span class="tag">' + esc(CtUtil.quando(c.quando)) + '</span></div><p>' + esc(c.texto) + '</p></li>';
            }).join('');
            box.innerHTML =
                '<div class="ct-ac-grid">' + (un || '<p class="tag">Sem unidades.</p>') + '</div>' +
                '<div class="im-acomp"><div class="im-acomp-topo"><strong>Acompanhamento</strong><span class="tag">o time de Implantação registra aqui; você também pode comentar</span></div>' +
                '<form class="im-acomp-form" id="ctComForm"><textarea rows="2" placeholder="Ex.: Falei com o cliente, ele libera o acesso amanhã às 9h."></textarea>' +
                '<div class="im-acomp-acoes"><span></span><button type="submit">Comentar</button></div></form>' +
                (coms ? '<ol class="im-coments">' + coms + '</ol>' : '<p class="tag">Nenhum registro ainda.</p>') + '</div>';
            box.querySelector('#ctComForm').onsubmit = function (e) {
                e.preventDefault();
                var t = box.querySelector('#ctComForm textarea').value.trim(); if (!t) return;
                ContratosDados.comentar(contratoId, a.id, t, 'nota').then(function () { self.aviso('Comentário enviado para o time de Implantação.'); self.carregarAcompanhamento(contratoId, box); })
                    .catch(function (e2) { self.erro(e2); });
            };
        }).catch(function (e) { box.innerHTML = '<p class="tag">' + esc(e.message) + '</p>'; });
    },

    carregarStorages: function (k) {
        var box = document.getElementById('ctStorages'); if (!box || typeof StoragesPacs === 'undefined') { if (box) box.innerHTML = '<p class="tag">Falta o arquivo js/storages.js.</p>'; return; }
        ContratosDados.storagesDoCliente(k.cliente_id, k.id).then(function (r) {
            var nomes = {}; (r.unidades || []).forEach(function (u) { nomes[u.id] = u.nome; });
            var lista = (r.storages || []).map(function (s) {
                return { nome: s.nome, url: s.url, unidades: (s.unidades || []).filter(function (id) { return nomes[id]; }).map(function (id) { return nomes[id]; }), total: (s.unidades || []).length };
            }).filter(function (s) { return s.unidades.length || !s.total; });
            box.innerHTML = StoragesPacs.listaHtml(lista, 'Nenhum storage informado. Use Editar para colocar a URL do PACS.');
        }).catch(function (e) { box.innerHTML = '<p class="tag">' + Docs.esc(e.message) + '</p>'; });
    },
    carregarAnexos: function (id) {
        var self = this, esc = Docs.esc.bind(Docs), box = document.getElementById('ctAnexos'); if (!box) return;
        ContratosDados.listarAnexos(id).then(function (l) {
            box.innerHTML = l.length ? '<ul class="ct-anexos">' + l.map(function (a) {
                return '<li><button type="button" class="at-link" data-path="' + esc(a.path) + '">📄 ' + esc(a.nome) + '</button>' +
                       (a.tamanho ? ' <span class="tag">' + Math.max(1, Math.round(a.tamanho / 1024)) + ' KB</span>' : '') + '</li>';
            }).join('') + '</ul>' : '<p class="tag">Nenhum anexo. Guarde aqui o contrato assinado e os aditivos.</p>';
            box.querySelectorAll('[data-path]').forEach(function (b) {
                b.onclick = function () {
                    var janela = window.open('', '_blank');
                    ContratosDados.linkAnexo(b.dataset.path).then(function (url) {
                        if (url && janela) janela.location = url; else if (janela) janela.close();
                    }).catch(function (e) { if (janela) janela.close(); self.erro(e); });
                };
            });
        }).catch(function (e) { box.innerHTML = '<p class="tag">' + esc(e.message) + '</p>'; });
    },
    historicoHtml: function (lista) {
        var esc = Docs.esc.bind(Docs), self = this;
        if (!lista.length) return '<p class="tag">Sem registros.</p>';
        var ROT = { cliente_id: 'Cliente', numero: 'Número', status: 'Status', inicio: 'Início', fim: 'Fim', minimo_mensal: 'Mínimo mensal',
                    dia_vencimento: 'Dia de vencimento', reajuste: 'Reajuste', forma_pagamento: 'Pagamento', obs: 'Observações',
                    produtos: 'Produtos', integracao_sistema: 'Sistema integrado', armazenamento: 'Armazenamento',
                    armazenamento_capacidade: 'Capacidade do armazenamento', armazenamento_guarda: 'Tempo de guarda', armazenamento_obs: 'Detalhes do armazenamento' };
        var fmt = function (k, v) {
            if (v === null || v === undefined || v === '') return '—';
            if (k === 'minimo_mensal') return CtUtil.dinheiro(v);
            if (k === 'inicio' || k === 'fim') return CtUtil.dataFmt(v);
            if (k === 'status') return self.STATUS[v] || v;
            if (k === 'armazenamento') return { padrao: 'Padrão', acordado: 'Acordado' }[v] || v;
            if (k === 'produtos') return (v || []).map(function (x) { return { router: 'Router', worklist: 'Worklist', integracao: 'Integração' }[x] || x; }).join(', ') || '—';
            return String(v);
        };
        var precosTxt = function (l) { return (l || []).map(function (p) { return p.modalidade + (p.descricao ? ' (' + p.descricao + ')' : '') + ' ' + CtUtil.dinheiro(p.valor); }).join(', ') || '—'; };
        return '<ol class="ct-hist">' + lista.map(function (h) {
            var det = '', d = h.detalhes || {};
            if (h.acao === 'editado') {
                det = '<ul>' + Object.keys(d).map(function (k) {
                    if (k === 'precos') return '<li><b>Preços:</b> ' + esc(precosTxt(d[k].de)) + ' → <b>' + esc(precosTxt(d[k].para)) + '</b></li>';
                    if (k === 'unidades') return '<li><b>Unidades:</b> ' + esc((d[k].de || []).join(', ') || '—') + ' → <b>' + esc((d[k].para || []).join(', ') || '—') + '</b></li>';
                    return '<li><b>' + esc(ROT[k] || k) + ':</b> ' + esc(fmt(k, d[k].de)) + ' → <b>' + esc(fmt(k, d[k].para)) + '</b></li>';
                }).join('') + '</ul>';
            } else if (d.motivo) det = '<p>Motivo: ' + esc(d.motivo) + '</p>';
            else if (d.arquivo) det = '<p>' + esc(d.arquivo) + '</p>';
            else if (d.linha) det = '<p class="tag">linha ' + esc(String(d.linha)) + ' da planilha</p>';
            return '<li><div><b>' + esc(h.acao.charAt(0).toUpperCase() + h.acao.slice(1)) + '</b> · ' + esc(h.quem_nome || '—') +
                   ' <span class="tag">' + esc(CtUtil.quando(h.quando)) + '</span></div>' + det + '</li>';
        }).join('') + '</ol>';
    },
    // Apagar de vez (contrato criado por engano). Pede para digitar APAGAR.
    apagarContrato: function (k) {
        var self = this, esc = Docs.esc.bind(Docs), rascunho = ['rascunho', 'recusado', 'perdida'].indexOf(k.status) >= 0;
        var m = this.modal('<h2>🗑 Apagar ' + (rascunho ? 'proposta' : 'contrato') + '</h2>' +
            '<p><b>' + esc(k.cliente_nome) + '</b>' + (k.numero ? ' · ' + esc(k.numero) : '') + ' · ' + this.selo(k.status, k.fim) + '</p>' +
            '<p class="ct-recusa">' + (rascunho ? 'A proposta' : 'O contrato') + ' some da listagem, junto com os preços e o histórico. O cliente e as unidades continuam cadastrados. ' +
              (rascunho ? '' : 'Use isto só para contrato <b>criado por engano</b>; contrato que terminou é <b>Encerrar</b>. ') +
              'Uma cópia fica guardada no banco para recuperar, se precisar.</p>' +
            '<div id="apImpl" class="tag">Verificando implantação…</div>' +
            '<label class="ct-apagar-conf"><span>Para confirmar, digite <b>APAGAR</b></span><input type="text" id="apConf" autocomplete="off"></label>' +
            '<p class="at-login-msg" id="apMsg" role="alert"></p>' +
            '<div class="ct-acoes-form"><button type="button" class="sec" id="apCanc">Cancelar</button><button type="button" class="del-btn" id="apOk" disabled>Apagar de vez</button></div>');
        var comImpl = false, box = m.querySelector('#apImpl');
        ContratosDados.implantacaoParaApagar(k.id).then(function (im) {
            if (!im) { box.textContent = ''; return; }
            var IM = { planejada: 'nova, ninguém começou', andamento: 'em andamento', pausada: 'pausada', concluida: 'concluída' };
            var intocada = im.status === 'planejada' && !im.feitos && !im.responsavel;
            comImpl = intocada;
            box.className = 'ct-info';
            box.innerHTML = 'Este contrato já virou implantação (' + esc(IM[im.status] || im.status) + (im.responsavel ? ', com ' + esc(im.responsavel) : '') + (im.feitos ? ', ' + im.feitos + ' itens feitos' : '') + ').' +
                '<label class="pw-check"><input type="checkbox" id="apImplCb"' + (intocada ? ' checked' : '') + '> Apagar também a implantação</label>' +
                '<span class="tag">Desmarcado: a implantação continua para o time de Implantação, só sem o contrato.</span>';
            box.querySelector('#apImplCb').onchange = function (e) { comImpl = e.target.checked; };
        }).catch(function (e) { box.textContent = e.message; });
        var conf = m.querySelector('#apConf'), ok = m.querySelector('#apOk');
        conf.focus();
        conf.oninput = function () { ok.disabled = conf.value.trim().toUpperCase() !== 'APAGAR'; };
        m.querySelector('#apCanc').onclick = function () { m.fechar(); };
        ok.onclick = function () {
            ok.disabled = true;
            ContratosDados.apagar(k.id, comImpl).then(function () {
                m.fechar(); self.aviso((rascunho ? 'Proposta' : 'Contrato') + ' apagado' + (rascunho ? 'a' : '') + '.'); self.atualizarContaAprov(); self.irPara('contratos');
            }).catch(function (e) { m.querySelector('#apMsg').textContent = e.message; ok.disabled = false; });
        };
    },

    acaoContrato: function (k, acao, d) {
        var self = this;
        if (acao === 'editar') return this.formContrato(d);
        if (acao === 'apagar') return this.apagarContrato(k);
        var feito = function (msg) { self.aviso(msg); self.atualizarContaAprov(); if (acao === 'excluir') self.irPara('contratos'); else self.verContrato(k.id); };
        var rodar = function (motivo) { return ContratosDados.acao(k.id, acao, motivo).then(function () { feito({ enviar_cliente: 'Proposta marcada como enviada ao cliente.', enviar: 'Enviado para a gestão comercial aprovar.', cliente_recusou: 'Proposta marcada como perdida.', reabrir: 'Proposta reaberta.', aprovar: 'Aprovado! A implantação foi criada para o time de Implantação.', recusar: 'Proposta recusada.', encerrar: 'Contrato encerrado.', reativar: 'Contrato reativado.', excluir: 'Proposta excluída.' }[acao]); }).catch(function (e) { self.erro(e); }); };
        if (acao === 'recusar') return this.pedirTexto('Recusar proposta', 'Explique o que precisa ser corrigido. O comercial vê este motivo.', true).then(function (m) { if (m) rodar(m); });
        if (acao === 'cliente_recusou') return this.pedirTexto('Cliente recusou', 'Por que o cliente recusou? (opcional, ajuda nas próximas propostas)', false).then(function (m) { if (m !== null) rodar(m); });
        if (acao === 'aprovar' && !confirm('Aprovar? O contrato fica ativo e a implantação é criada para o time de Implantação.')) return;
        if (acao === 'encerrar') return this.pedirTexto('Encerrar contrato', 'Motivo do encerramento (opcional).', false).then(function (m) { if (m !== null) rodar(m); });
        if (acao === 'excluir' && !confirm('Excluir este contrato? Isso não pode ser desfeito.')) return;
        rodar();
    },

    // ---------- Formulário de contrato (novo / editar) ----------
    formContrato: function (d) {
        var self = this, esc = Docs.esc.bind(Docs), k = d ? d.contrato : {};
        var editando = !!(d && !d.novo && k.id), st = editando ? k.status : undefined, ap = this.podeAprovar;
        var precos = d ? d.precos.map(function (p) { return Object.assign({}, p); }) : this.MODALIDADES.slice(0, 5).map(function (m) { return { modalidade: m, valor: '' }; });
        var unidadesSel = d ? (d.unidades || []).map(function (u) { return u.id; }) : [];
        var cliente = d && k.cliente_id ? { id: k.cliente_id, nome: k.cliente_nome, cnpj: k.cliente_cnpj } : null;
        var opts = function (lista, atual) {
            var l = lista.slice(); if (atual && l.indexOf(atual) < 0) l.push(atual);
            return '<option value="">—</option>' + l.map(function (o) { return '<option' + (o === atual ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('');
        };
        var m = this.modal(
            '<h2>' + (editando ? (st === 'ativo' || st === 'encerrado' ? 'Editar contrato' : 'Editar proposta') : 'Nova proposta') + '</h2>' +
            (this.podeGerir && st === 'ativo' ? '<p class="ct-info">Contrato ativo: as mudanças ficam registradas no histórico com os valores antigos e novos.</p>' : '') +
            (!this.podeGerir && st === 'aguardando' ? '<p class="ct-info">Ao salvar, a proposta volta para elaboração até você enviar de novo para aprovação.</p>' : '') +
            '<div class="qr-barra"><button type="button" class="sec" id="fQuadro"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/></svg> Colar quadro resumo</button>' +
              '<span class="tag">Preenche cliente, início, exames e contatos a partir do Excel do comercial.</span></div>' +
            '<form id="ctForm" class="ct-form" novalidate>' +
            '<fieldset><legend>Cliente</legend>' +
              '<div class="ct-cli-escolha"><input type="search" id="fCliBusca" placeholder="Buscar cliente por nome ou CNPJ" autocomplete="off"' + (cliente ? ' hidden' : '') + '>' +
              '<div id="fCliSel" class="ct-cli-sel"' + (cliente ? '' : ' hidden') + '></div>' +
              '<div id="fCliRes" class="ct-cli-res" hidden></div>' +
              '<button type="button" class="at-link" id="fCliNovo">+ Cadastrar cliente novo</button></div>' +
            '</fieldset>' +
            '<fieldset><legend>Condições</legend><div class="ct-campos">' +
              '<label>Nº do contrato<input type="text" id="fNumero" value="' + esc(k.numero || '') + '" placeholder="Ex.: CT-2026-015"></label>' +
              '<label>Início<input type="date" id="fInicio" value="' + esc(k.inicio || '') + '"></label>' +
              '<label>Fim<input type="date" id="fFim" value="' + esc(k.fim || '') + '"></label>' +
              '<label>Mínimo mensal (R$)<input type="text" inputmode="decimal" class="ct-reais" id="fMinimo" value="' + (k.minimo_mensal != null ? CtUtil.reaisCampo(k.minimo_mensal) : '') + '" placeholder="0,00"></label>' +
              '<label>Dia de vencimento<input type="number" id="fVenc" min="1" max="31" value="' + esc(k.dia_vencimento || '') + '"></label>' +
              '<label>Reajuste<select id="fReajuste">' + opts(this.REAJUSTES, k.reajuste) + '</select></label>' +
              '<label>Pagamento<select id="fPagamento">' + opts(this.PAGAMENTOS, k.forma_pagamento) + '</select></label>' +
            '</div><label class="ct-full">Observações<textarea id="fObs" rows="2">' + esc(k.obs || '') + '</textarea></label></fieldset>' +
            '<fieldset><legend>Produtos contratados</legend><div class="ct-produtos-form">' +
              '<label class="pw-check"><input type="checkbox" id="fRouter"' + ((k.produtos || []).indexOf('router') >= 0 ? ' checked' : '') + '> Router</label>' +
              '<label>Worklist<select id="fWorklist">' +
                [['', 'Não contratado'], ['worklist', 'Worklist'], ['integracao', 'Worklist + integração']].map(function (o) {
                    var atual = (k.produtos || []).indexOf('integracao') >= 0 ? 'integracao' : (k.produtos || []).indexOf('worklist') >= 0 ? 'worklist' : '';
                    return '<option value="' + o[0] + '"' + (o[0] === atual ? ' selected' : '') + '>' + o[1] + '</option>';
                }).join('') + '</select></label>' +
              '<label id="fSistemaBox"' + ((k.produtos || []).indexOf('integracao') >= 0 ? '' : ' hidden') + '>Com qual sistema? *<input type="text" id="fSistema" list="fSistemas" value="' + esc(k.integracao_sistema || '') + '" placeholder="Ex.: Tasy, MV, Pixeon"></label>' +
              '<datalist id="fSistemas">' + this.SISTEMAS.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>' +
            '</div><p class="tag">O checklist da implantação é montado com o que for marcado aqui.</p></fieldset>' +
            '<fieldset><legend>Armazenamento contratado</legend><div class="ct-campos">' +
              '<label>Tipo<select id="fArm">' + [['', '—'], ['padrao', 'Padrão'], ['acordado', 'Acordado']].map(function (o) {
                  return '<option value="' + o[0] + '"' + ((k.armazenamento || '') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
              '<label>Capacidade<input type="text" id="fArmCap" value="' + esc(k.armazenamento_capacidade || '') + '" placeholder="Ex.: 2 TB"></label>' +
              '<label>Tempo de guarda<input type="text" id="fArmGuarda" value="' + esc(k.armazenamento_guarda || '') + '" placeholder="Ex.: 5 anos"></label>' +
            '</div><label class="ct-full">Detalhes do armazenamento<input type="text" id="fArmObs" value="' + esc(k.armazenamento_obs || '') + '" placeholder="Ex.: armazenamento de todas as imagens e laudos"></label>' +
              '<h4 class="ct-sub">Storages (URL do PACS)</h4><p class="tag">Digite a URL do PACS. Se o cliente já tem storage cadastrado, ela é preenchida sozinha ao escolher o cliente (ou pelo CNPJ do quadro resumo). Unidades que usam o mesmo storage ficam no mesmo item.</p><div id="fStorages"></div></fieldset>' +
            '<fieldset><legend>Preços por exame</legend>' +
              '<table class="ct-mini ct-precos-edit"><thead><tr><th>Modalidade</th><th>Descrição (opcional)</th><th>Valor (R$)</th><th>Urgência (R$)</th><th></th></tr></thead><tbody id="fPrecos"></tbody></table>' +
              '<datalist id="fModalidades">' + this.MODALIDADES.map(function (x) { return '<option value="' + x + '">'; }).join('') + '</datalist>' +
              '<button type="button" class="sec" id="fAddPreco">+ Modalidade</button>' +
            '</fieldset>' +
            '<fieldset><legend>Unidades atendidas</legend><div id="fUnidades"><p class="tag">Escolha o cliente primeiro.</p></div></fieldset>' +
            '<p class="at-login-msg" id="fMsg" role="alert"></p>' +
            '<div class="ct-acoes-form">' +
              '<button type="button" class="sec" data-salvar="rascunho">' + (editando && ['rascunho', 'recusado', 'perdida'].indexOf(st) < 0 ? 'Salvar' : 'Salvar proposta') + '</button>' +
              (!st || st === 'rascunho' || st === 'recusado' ? '<button type="button" class="sec" data-salvar="enviar_cliente">📤 Salvar e enviar ao cliente</button>' : '') +
              (st !== 'ativo' && st !== 'encerrado' && st !== 'aguardando' ? '<button type="button" data-salvar="enviar">✓ Cliente aceitou: enviar para aprovação</button>' : '') +
              (ap && st !== 'ativo' && st !== 'encerrado' ? '<button type="button" class="ct-btn-ok" data-salvar="ativar">Salvar e aprovar</button>' : '') +
            '</div></form>', true);

        var msg = m.querySelector('#fMsg');
        m.querySelector('#fWorklist').onchange = function (e) {
            var box = m.querySelector('#fSistemaBox'); box.hidden = e.target.value !== 'integracao';
            if (!box.hidden) m.querySelector('#fSistema').focus();
        };
        // --- cliente ---
        var desenharCliente = function () {
            var sel = m.querySelector('#fCliSel'), busca = m.querySelector('#fCliBusca');
            if (cliente) {
                sel.hidden = false; busca.hidden = true; m.querySelector('#fCliRes').hidden = true;
                sel.innerHTML = '<b>' + esc(cliente.nome) + '</b>' + (cliente.cnpj ? ' <span class="tag">' + esc(CtUtil.cnpjFmt(cliente.cnpj)) + '</span>' : '') +
                    ' <button type="button" class="at-link" id="fCliTrocar">trocar</button>';
                sel.querySelector('#fCliTrocar').onclick = function () { cliente = null; unidadesSel = []; desenharCliente(); busca.focus(); };
                carregarUnidades();
            } else {
                sel.hidden = true; busca.hidden = false;
                m.querySelector('#fUnidades').innerHTML = '<p class="tag">Escolha o cliente primeiro.</p>';
            }
        };
        var tBusca;
        m.querySelector('#fCliBusca').oninput = function (e) {
            clearTimeout(tBusca);
            var res = m.querySelector('#fCliRes');
            tBusca = setTimeout(function () {
                ContratosDados.buscarClientes(e.target.value).then(function (l) {
                    res.hidden = false;
                    res.innerHTML = l.length ? l.map(function (c) {
                        return '<button type="button" data-id="' + c.id + '"><b>' + esc(c.nome) + '</b>' + (c.cnpj ? ' <span class="tag">' + esc(CtUtil.cnpjFmt(c.cnpj)) + '</span>' : '') + '</button>';
                    }).join('') : '<p class="tag">Nenhum cliente encontrado. Use "+ Cadastrar cliente novo".</p>';
                    res.querySelectorAll('[data-id]').forEach(function (b) {
                        b.onclick = function () { var c = l.find(function (x) { return x.id === Number(b.dataset.id); }); cliente = c; unidadesSel = []; desenharCliente(); };
                    });
                }).catch(function (e2) { res.hidden = false; res.textContent = e2.message; });
            }, 250);
        };
        m.querySelector('#fCliBusca').onfocus = function (e) { if (!e.target.value) e.target.dispatchEvent(new Event('input')); };
        m.querySelector('#fCliNovo').onclick = function () {
            self.formCliente(null, function (id, dados) { cliente = { id: id, nome: dados.nome, cnpj: CtUtil.cnpjNormal(dados.cnpj) }; unidadesSel = []; desenharCliente(); });
        };
        // --- unidades ---
        // --- storages do PACS (23_storages_pacs.sql) ---
        var unidadesCli = [], edStorages = null, storagesCli = null;
        var unidadesMarcadas = function () { return unidadesCli.filter(function (u) { return unidadesSel.indexOf(u.id) >= 0; }).map(function (u) { return { id: u.id, nome: u.nome }; }); };
        var carregarStorages = function () {
            if (!edStorages) return;
            if (storagesCli && storagesCli.cliente === cliente.id) { edStorages.definirUnidades(unidadesMarcadas()); return; }
            var cid = cliente.id;
            edStorages.definirUnidades(unidadesMarcadas());
            ContratosDados.storagesDoCliente(cid, null).then(function (r) {
                if (!cliente || cliente.id !== cid) return;
                storagesCli = { cliente: cid };
                var n = edStorages.carregar(r.storages || []);
                if (n) self.aviso('Este cliente já tem ' + (n === 1 ? 'um storage cadastrado' : n + ' storages cadastrados') + ': a URL do PACS foi preenchida.');
            }).catch(function (e) { var b = m.querySelector('#fStorages'); if (b) b.insertAdjacentHTML('afterbegin', '<p class="tag">' + esc(e.message) + '</p>'); });
        };
        m.querySelector('#fUnidades').addEventListener('change', function () { setTimeout(function () { if (edStorages) edStorages.definirUnidades(unidadesMarcadas()); }, 0); });
        m.querySelector('#fUnidades').addEventListener('click', function (e) { if (e.target.closest('#fUnTodas, #fUnNenhuma')) setTimeout(function () { if (edStorages) edStorages.definirUnidades(unidadesMarcadas()); }, 0); });
        var carregarUnidades = function () {
            var box = m.querySelector('#fUnidades');
            box.innerHTML = '<p class="tag">Carregando unidades...</p>';
            ContratosDados.unidadesDoCliente(cliente.id).then(function (l) {
                unidadesCli = l || []; carregarStorages();
                var html = l.length ? '<div class="ct-un-topo"><button type="button" class="at-link" id="fUnTodas">marcar todas</button> · <button type="button" class="at-link" id="fUnNenhuma">desmarcar</button>' +
                    (l.length > 12 ? ' <input type="search" id="fUnFiltro" placeholder="Filtrar unidades">' : '') + '</div>' +
                    '<div class="ct-un-lista">' + l.map(function (u) {
                        return '<label class="pw-check" data-nome="' + esc(CtUtil.chave(u.nome)) + '"><input type="checkbox" value="' + u.id + '"' + (unidadesSel.indexOf(u.id) >= 0 ? ' checked' : '') + '> ' + esc(u.nome) +
                               (u.cidade || u.uf ? ' <span class="tag">' + esc([u.cidade, u.uf].filter(Boolean).join('/')) + '</span>' : '') + '</label>';
                    }).join('') + '</div>' : '<p class="tag">Este cliente ainda não tem unidades.</p>';
                box.innerHTML = html + '<div class="ct-un-nova"><input type="text" id="fUnNome" placeholder="Nome da nova unidade"><button type="button" class="sec" id="fUnAdd">+ Adicionar unidade</button></div>';
                box.querySelectorAll('input[type=checkbox]').forEach(function (cb) {
                    cb.onchange = function () { var id = Number(cb.value); unidadesSel = unidadesSel.filter(function (x) { return x !== id; }); if (cb.checked) unidadesSel.push(id); };
                });
                var todas = box.querySelector('#fUnTodas');
                if (todas) {
                    todas.onclick = function () { box.querySelectorAll('.ct-un-lista label:not([hidden]) input').forEach(function (cb) { cb.checked = true; cb.onchange(); }); };
                    box.querySelector('#fUnNenhuma').onclick = function () { box.querySelectorAll('.ct-un-lista input').forEach(function (cb) { cb.checked = false; }); unidadesSel = []; };
                }
                var filtro = box.querySelector('#fUnFiltro');
                if (filtro) filtro.oninput = function () { var q = CtUtil.chave(filtro.value); box.querySelectorAll('.ct-un-lista label').forEach(function (lb) { lb.hidden = q && lb.dataset.nome.indexOf(q) < 0; }); };
                box.querySelector('#fUnAdd').onclick = function () {
                    var nome = box.querySelector('#fUnNome').value.trim(); if (!nome) return;
                    ContratosDados.salvarUnidade({ cliente_id: cliente.id, nome: nome }).then(function (id) { unidadesSel.push(Number(id)); carregarUnidades(); })
                        .catch(function (e) { self.erro(e); });
                };
            }).catch(function (e) { box.innerHTML = '<p class="tag">' + esc(e.message) + '</p>'; });
        };
        // --- preços ---
        var tbody = m.querySelector('#fPrecos');
        var desenharPrecos = function () {
            tbody.innerHTML = precos.map(function (p, i) {
                var v = function (x) { return x === null || x === undefined || x === '' ? '' : CtUtil.reaisCampo(x); };
                return '<tr data-i="' + i + '"><td><input type="text" list="fModalidades" data-c="modalidade" value="' + esc(p.modalidade || '') + '"></td>' +
                    '<td><input type="text" data-c="descricao" value="' + esc(p.descricao || '') + '" placeholder="Ex.: com contraste"></td>' +
                    '<td><input type="text" inputmode="decimal" class="ct-reais" data-c="valor" value="' + esc(v(p.valor)) + '" placeholder="0,00"></td>' +
                    '<td><input type="text" inputmode="decimal" class="ct-reais" data-c="valor_urgencia" value="' + esc(v(p.valor_urgencia)) + '" placeholder="—"></td>' +
                    '<td><button type="button" class="at-link" data-rem="' + i + '" title="Remover">✕</button></td></tr>';
            }).join('');
            tbody.querySelectorAll('input').forEach(function (inp) {
                inp.oninput = function () { precos[Number(inp.closest('tr').dataset.i)][inp.dataset.c] = inp.value; };
            });
            tbody.querySelectorAll('[data-rem]').forEach(function (b) { b.onclick = function () { precos.splice(Number(b.dataset.rem), 1); desenharPrecos(); }; });
        };
        m.querySelector('#fAddPreco').onclick = function () { precos.push({ modalidade: '', valor: '' }); desenharPrecos(); tbody.querySelector('tr:last-child input').focus(); };
        desenharPrecos();
        if (typeof StoragesPacs !== 'undefined') edStorages = StoragesPacs.editor(m.querySelector('#fStorages'), [], []);
        else m.querySelector('#fStorages').innerHTML = '<p class="ct-aviso-falta">O campo da URL não carregou: falta o arquivo <code>js/storages.js</code> no site ou a linha <code>&lt;script src="js/storages.js"&gt;&lt;/script&gt;</code> no <code>index.html</code>.</p>';
        desenharCliente();

        // --- quadro resumo do comercial (Excel) ---
        m.querySelector('#fQuadro').onclick = function () {
            if (typeof QuadroResumo === 'undefined') { self.erro('Falta o arquivo js/quadro-resumo.js no site.'); return; }
            var q = null;
            var mq = self.modal('<h2>Quadro resumo</h2>' +
                '<p class="tag">No Excel, selecione o quadro inteiro (Ctrl+A), copie (Ctrl+C) e cole aqui (Ctrl+V). Ou escolha o arquivo.</p>' +
                '<textarea id="qrTexto" class="qr-texto" rows="6" placeholder="Cole aqui o quadro resumo…"></textarea>' +
                '<div class="qr-acoes"><label class="btn sec">Escolher arquivo .xlsx<input type="file" id="qrArq" accept=".xlsx,.xls" hidden></label><span class="tag" id="qrArqNome"></span></div>' +
                '<div id="qrPrevia"></div><p class="at-login-msg" id="qrMsg" role="alert"></p>' +
                '<div class="ct-acoes-form"><button type="button" id="qrPreencher" disabled>Preencher o formulário</button></div>', true);
            var previa = mq.querySelector('#qrPrevia'), qmsg = mq.querySelector('#qrMsg'), bt = mq.querySelector('#qrPreencher');
            var mostrar = function (grade) {
                qmsg.textContent = '';
                q = QuadroResumo.ler(grade);
                var achou = q.cnpj || q.razao_social || q.nome_fantasia;
                if (!achou) { previa.innerHTML = ''; bt.disabled = true; qmsg.textContent = 'Não encontrei o quadro resumo aqui. Confira se copiou desde "QUADRO RESUMO" até o fim.'; return; }
                previa.innerHTML = '<h3 class="qr-tit">O que eu entendi</h3>' + QuadroResumo.previaHtml(q);
                bt.disabled = false;
            };
            var t;
            mq.querySelector('#qrTexto').addEventListener('input', function (e) {
                clearTimeout(t); t = setTimeout(function () { if (e.target.value.trim()) mostrar(QuadroResumo.deTexto(e.target.value)); }, 200);
            });
            mq.querySelector('#qrArq').onchange = function (e) {
                var f = e.target.files[0]; if (!f) return;
                mq.querySelector('#qrArqNome').textContent = f.name;
                QuadroResumo.deArquivo(f).then(mostrar).catch(function (e2) { qmsg.textContent = e2.message; });
            };
            mq.querySelector('#qrTexto').focus();
            bt.onclick = function () {
                if (!q) return;
                // Início, exames e observações
                if (q.inicio_iso) m.querySelector('#fInicio').value = q.inicio_iso;
                if (q.armazenamento_tipo) {
                    m.querySelector('#fArm').value = q.armazenamento_tipo;
                    if (q.armazenamento_detalhe && !m.querySelector('#fArmObs').value.trim()) m.querySelector('#fArmObs').value = q.armazenamento_detalhe;
                }
                var comValor = q.precos.filter(function (p) { return p.valor; });
                if (comValor.length) {
                    precos = comValor.map(function (p) { return { modalidade: p.modalidade, descricao: p.descricao, valor: CtUtil.valor(p.valor), valor_urgencia: p.valor_urgencia ? CtUtil.valor(p.valor_urgencia) : '' }; });
                    desenharPrecos();
                }
                var obs = m.querySelector('#fObs'), txt = QuadroResumo.textoObs(q);
                if (txt) obs.value = obs.value.replace(/(^|\n)Quadro resumo[\s\S]*$/, '').trim() + (obs.value.trim() ? '\n\n' : '') + txt;
                obs.rows = Math.min(14, Math.max(4, obs.value.split('\n').length));
                mq.fechar();
                // Cliente e unidade: procura primeiro uma UNIDADE com o mesmo CNPJ, depois o CLIENTE; senão cadastra
                var cnpj = q.cnpj && CtUtil.cnpjValido(q.cnpj) ? CtUtil.cnpjNormal(q.cnpj) : '';
                var nome = q.nome_fantasia || q.razao_social || '';
                var op = q.contatos.operacional || {};
                var dadosUnidade = function (cliId) {
                    return { cliente_id: cliId, nome: nome || 'Matriz', cnpj: cnpj, endereco: q.endereco, cidade: q.cidade, uf: q.uf,
                             contato_nome: op.nome, contato_fone: op.fone, contato_email: op.email };
                };
                // Marca a unidade do quadro (a que já existe com esse CNPJ ou uma nova criada agora)
                var ligarUnidade = function (cliId, unidadeExistente) {
                    if (unidadeExistente) return Promise.resolve({ id: unidadeExistente.id, nova: false, nome: unidadeExistente.nome });
                    return ContratosDados.unidadesDoCliente(cliId).then(function (l) {
                        var mesma = (l || []).find(function (u) { return (cnpj && u.cnpj === cnpj) || CtUtil.chave(u.nome) === CtUtil.chave(nome); });
                        if (mesma) return { id: mesma.id, nova: false, nome: mesma.nome };
                        return ContratosDados.salvarUnidade(dadosUnidade(cliId)).then(function (id) { return { id: Number(id), nova: true, nome: nome }; });
                    });
                };
                var aplicar = function (cli, unidadeExistente) {
                    cliente = { id: cli.id, nome: cli.nome, cnpj: cli.cnpj };
                    return ligarUnidade(cli.id, unidadeExistente).then(function (u) {
                        unidadesSel = [u.id]; desenharCliente();
                        self.aviso('Quadro resumo aplicado. Cliente: ' + cli.nome + ' · unidade ' + (u.nova ? 'cadastrada' : 'já existente') + ': ' + u.nome + '.');
                    });
                };
                (cnpj ? ContratosDados.unidadePorCnpj(cnpj) : Promise.resolve(null)).then(function (un) {
                    if (un && un.cliente) return aplicar(un.cliente, un);
                    return ContratosDados.buscarClientes(cnpj || nome).then(function (l) {
                        var achado = (l || []).find(function (c) { return cnpj ? c.cnpj === cnpj : CtUtil.chave(c.nome) === CtUtil.chave(nome); });
                        if (achado) return aplicar(achado, null);
                        self.formCliente({ nome: nome, razao_social: q.razao_social, cnpj: cnpj || CtUtil.soDigitos(q.cnpj || ''), endereco: q.endereco, cidade: q.cidade, uf: q.uf,
                                           contato_nome: op.nome, contato_fone: op.fone, contato_email: op.email },
                            function (id, dados) { aplicar({ id: id, nome: dados.nome, cnpj: CtUtil.cnpjNormal(dados.cnpj) }, null).catch(function (e3) { self.erro(e3); }); });
                        self.aviso(q.cnpj && !cnpj ? 'Atenção: o CNPJ do quadro (' + q.cnpj + ') não é válido. Confira com o comercial.' : 'Quadro resumo aplicado. Confira e salve o cadastro do cliente novo (falta só o CEP); a unidade é criada junto.', q.cnpj && !cnpj ? 'erro' : undefined);
                    });
                }).catch(function (e2) { self.erro(e2); });
            };
        };

        // --- salvar ---
        m.querySelectorAll('[data-salvar]').forEach(function (b) {
            b.onclick = function () {
                msg.textContent = '';
                var v = function (id) { return m.querySelector(id).value.trim(); };
                if (!cliente) { msg.textContent = 'Escolha o cliente.'; return; }
                var min = CtUtil.valor(v('#fMinimo'));
                if (Number.isNaN(min)) { msg.textContent = 'Mínimo mensal inválido.'; return; }
                if (v('#fInicio') && v('#fFim') && v('#fFim') < v('#fInicio')) { msg.textContent = 'O fim não pode ser antes do início.'; return; }
                var lista = [], erroPreco = '';
                precos.forEach(function (p) {
                    var mod = String(p.modalidade || '').trim(), val = CtUtil.valor(p.valor), urg = CtUtil.valor(p.valor_urgencia);
                    if (p.valor === '' || p.valor == null || !String(p.valor).trim()) return;   // sem valor = modalidade não contratada
                    if (!mod) erroPreco = 'Preencha a modalidade de todos os preços.';
                    else if (val === null || Number.isNaN(val)) erroPreco = 'Valor inválido em ' + mod + '.';
                    else if (Number.isNaN(urg)) erroPreco = 'Valor de urgência inválido em ' + mod + '.';
                    lista.push({ modalidade: mod.toUpperCase(), descricao: String(p.descricao || '').trim(), valor: val, valor_urgencia: urg });
                });
                if (erroPreco) { msg.textContent = erroPreco; return; }
                if (b.dataset.salvar !== 'rascunho' && !lista.length) { msg.textContent = 'Informe pelo menos um preço antes de enviar.'; return; }
                var wl = v('#fWorklist'), produtos = [];
                if (m.querySelector('#fRouter').checked) produtos.push('router');
                if (wl) produtos.push('worklist');
                if (wl === 'integracao') produtos.push('integracao');
                if (wl === 'integracao' && !v('#fSistema')) { msg.textContent = 'Informe com qual sistema é a integração do Worklist.'; m.querySelector('#fSistema').focus(); return; }
                if (b.dataset.salvar === 'ativar' && !confirm('Aprovar? O contrato fica ativo e a implantação é criada para o time de Implantação.')) return;
                var dados = { id: editando ? k.id : null, cliente_id: cliente.id, numero: v('#fNumero'), inicio: v('#fInicio'), fim: v('#fFim'),
                    minimo_mensal: min, dia_vencimento: v('#fVenc'), reajuste: v('#fReajuste'), forma_pagamento: v('#fPagamento'), obs: v('#fObs'),
                    produtos: produtos, integracao_sistema: wl === 'integracao' ? v('#fSistema') : '',
                    armazenamento: v('#fArm'), armazenamento_capacidade: v('#fArmCap'), armazenamento_guarda: v('#fArmGuarda'), armazenamento_obs: v('#fArmObs'),
                    precos: lista, unidades: unidadesSel, enviar: b.dataset.salvar === 'enviar', enviar_cliente: b.dataset.salvar === 'enviar_cliente', ativar: b.dataset.salvar === 'ativar' };
                if (edStorages && edStorages.erro()) { msg.textContent = edStorages.erro(); return; }
                m.querySelectorAll('[data-salvar]').forEach(function (x) { x.disabled = true; });
                ContratosDados.salvarContrato(dados).then(function (id) {
                    if (edStorages && edStorages.mudou()) return ContratosDados.salvarStorages(cliente.id, edStorages.dados()).then(function () { return id; });
                    return id;
                }).then(function (id) {
                    m.fechar();
                    self.aviso(dados.ativar ? 'Aprovado! A implantação foi criada para o time de Implantação.' : dados.enviar ? 'Enviado para a gestão comercial aprovar.' : dados.enviar_cliente ? 'Proposta salva e marcada como enviada ao cliente.' : 'Proposta salva.');
                    self.atualizarContaAprov();
                    self.verContrato(Number(id));
                }).catch(function (e) { msg.textContent = e.message; m.querySelectorAll('[data-salvar]').forEach(function (x) { x.disabled = false; }); });
            };
        });
    },

    // ============================================================
    // Aba CLIENTES
    // ============================================================
    telaClientes: function (corpo) {
        var self = this, f = this.filtroCli, esc = Docs.esc.bind(Docs);
        this.clienteAberto = null;
        corpo.innerHTML =
            '<div class="ct-filtros"><input type="search" id="ctBuscaCli" placeholder="Buscar cliente por nome, razão social ou CNPJ" value="' + esc(f.busca) + '">' +
            '<button type="button" id="ctNovoCli">+ Novo cliente</button></div><div id="ctListaCli"><p class="vazio">Carregando...</p></div>';
        var t;
        corpo.querySelector('#ctBuscaCli').oninput = function (e) { clearTimeout(t); t = setTimeout(function () { f.busca = e.target.value; f.pagina = 1; self.carregarClientes(); }, 300); };
        corpo.querySelector('#ctNovoCli').onclick = function () { self.formCliente(null, function (id) { self.verCliente(id); }); };
        this.carregarClientes();
    },
    carregarClientes: function () {
        var self = this, f = this.filtroCli, esc = Docs.esc.bind(Docs), box = document.getElementById('ctListaCli'); if (!box) return;
        var pedido = this.pedidoCli = {};
        ContratosDados.listarClientes(f).then(function (r) {
            if (pedido !== self.pedidoCli) return;
            if (!r.total) { box.innerHTML = '<p class="vazio">' + (f.busca ? 'Nenhum cliente encontrado.' : 'Nenhum cliente ainda. Cadastre ou importe uma planilha na aba <b>Importar</b>.') + '</p>'; return; }
            box.innerHTML = '<div class="ct-tabela-wrap"><table class="ct-tabela"><thead><tr><th>Cliente</th><th>CNPJ</th><th>Cidade/UF</th><th class="num">Unidades</th><th class="num">Contratos ativos</th></tr></thead><tbody>' +
                r.itens.map(function (c) {
                    return '<tr data-id="' + c.id + '" tabindex="0"><td><strong>' + esc(c.nome) + '</strong>' + (c.razao_social && c.razao_social !== c.nome ? '<small>' + esc(c.razao_social) + '</small>' : '') + '</td>' +
                        '<td class="ct-nowrap">' + esc(c.cnpj ? CtUtil.cnpjFmt(c.cnpj) : '—') + '</td><td>' + esc([c.cidade, c.uf].filter(Boolean).join('/') || '—') + '</td>' +
                        '<td class="num">' + (c.n_unidades || 0) + '</td><td class="num">' + (c.n_contratos_ativos || 0) + (c.n_contratos > c.n_contratos_ativos ? ' <span class="tag">/ ' + c.n_contratos + '</span>' : '') + '</td></tr>';
                }).join('') + '</tbody></table></div>' + self.paginacao(r.total, f);
            box.querySelectorAll('tr[data-id]').forEach(function (tr) {
                var abrir = function () { self.verCliente(Number(tr.dataset.id)); };
                tr.onclick = abrir; tr.onkeydown = function (e) { if (e.key === 'Enter') abrir(); };
            });
            box.querySelectorAll('[data-pag]').forEach(function (b) { b.onclick = function () { f.pagina += Number(b.dataset.pag); self.carregarClientes(); }; });
        }).catch(function (e) { box.innerHTML = '<p class="vazio">' + esc(e.message) + '</p>'; });
    },
    verCliente: function (id) {
        var self = this, esc = Docs.esc.bind(Docs), corpo = document.getElementById('ctCorpo');
        this.clienteAberto = id;
        corpo.innerHTML = '<p class="vazio">Carregando cliente...</p>';
        ContratosDados.obterCliente(id).then(function (d) {
            var c = d.cliente, unFiltro = '';
            var info = function (rot, val) { return val ? '<div><span>' + rot + '</span><b>' + esc(val) + '</b></div>' : ''; };
            corpo.innerHTML =
                '<div class="ct-detalhe"><button type="button" class="at-link ct-voltar" id="ctVoltar">← Clientes</button>' +
                '<div class="ct-det-topo"><div><h2>' + esc(c.nome) + '</h2><div class="ct-det-sub">' + (c.cnpj ? '<span class="tag">CNPJ ' + esc(CtUtil.cnpjFmt(c.cnpj)) + '</span>' : '<span class="tag">sem CNPJ</span>') + '</div></div>' +
                '<div class="ct-det-acoes"><button type="button" class="sec" id="ctEditCli">✏️ Editar</button><button type="button" id="ctNovoCt">+ Contrato para este cliente</button></div></div>' +
                '<div class="ct-grid">' +
                  '<section class="ct-card"><h3>Dados</h3><div class="ct-info-grid">' +
                    info('Razão social', c.razao_social) + info('Endereço', c.endereco) + info('Cidade/UF', [c.cidade, c.uf].filter(Boolean).join('/')) +
                    info('CEP', c.cep ? CtUtil.cepFmt(c.cep) : '') +
                    info('Contato', c.contato_nome) + info('Telefone', c.contato_fone) + info('E-mail', c.contato_email) +
                  '</div>' + (c.obs ? '<p class="ct-obs">' + esc(c.obs) + '</p>' : '') + '</section>' +
                  '<section class="ct-card"><h3>Contratos (' + d.contratos.length + ')</h3>' +
                    (d.contratos.length ? '<ul class="ct-unidades">' + d.contratos.map(function (k) {
                        return '<li><button type="button" class="at-link" data-ct="' + k.id + '">' + esc(k.numero || 'Sem número') + '</button> ' + self.selo(k.status, k.fim) +
                               ' <span class="tag">' + CtUtil.dataFmt(k.inicio) + ' → ' + CtUtil.dataFmt(k.fim) + ' · mín. ' + CtUtil.dinheiro(k.minimo_mensal) + '</span></li>';
                    }).join('') + '</ul>' : '<p class="tag">Nenhum contrato.</p>') + '</section>' +
                '</div>' +
                '<section class="ct-card"><div class="ct-card-topo"><h3>Unidades (' + d.unidades.length + ')</h3>' +
                  '<input type="search" id="ctUnFiltro" placeholder="Filtrar unidades"><button type="button" class="sec" id="ctNovaUn">+ Unidade</button></div>' +
                  '<div id="ctUnTabela"></div></section></div>';
            var desenharUn = function () {
                var q = CtUtil.chave(unFiltro), l = d.unidades.filter(function (u) { return !q || CtUtil.chave(u.nome + ' ' + (u.cidade || '')).indexOf(q) >= 0; });
                var mostra = l.slice(0, 300);
                corpo.querySelector('#ctUnTabela').innerHTML = l.length ?
                    '<div class="ct-tabela-wrap"><table class="ct-tabela"><thead><tr><th>Unidade</th><th>CNPJ</th><th>Cidade/UF</th><th>Contato</th><th></th></tr></thead><tbody>' +
                    mostra.map(function (u) {
                        return '<tr class="' + (u.ativo ? '' : 'ct-inativo') + '"><td><b>' + esc(u.nome) + '</b>' + (u.endereco || u.cep ? '<small>' + esc([u.endereco, u.cep ? 'CEP ' + CtUtil.cepFmt(u.cep) : ''].filter(Boolean).join(' · ')) + '</small>' : '') + (u.ativo ? '' : ' <span class="tag">inativa</span>') + '</td>' +
                            '<td class="ct-nowrap">' + esc(u.cnpj ? CtUtil.cnpjFmt(u.cnpj) : '—') + '</td><td>' + esc([u.cidade, u.uf].filter(Boolean).join('/') || '—') + '</td>' +
                            '<td>' + esc([u.contato_nome, u.contato_fone, u.contato_email].filter(Boolean).join(' · ') || '—') + '</td>' +
                            '<td><button type="button" class="at-link" data-un="' + u.id + '">editar</button></td></tr>';
                    }).join('') + '</tbody></table></div>' + (l.length > mostra.length ? '<p class="tag">Mostrando 300 de ' + l.length + '. Use o filtro.</p>' : '')
                    : '<p class="tag">' + (q ? 'Nenhuma unidade com esse filtro.' : 'Nenhuma unidade cadastrada.') + '</p>';
                corpo.querySelectorAll('[data-un]').forEach(function (b) {
                    b.onclick = function () { var u = d.unidades.find(function (x) { return x.id === Number(b.dataset.un); }); self.formUnidade(u, c.id, function () { self.verCliente(id); }); };
                });
            };
            desenharUn();
            corpo.querySelector('#ctUnFiltro').oninput = function (e) { unFiltro = e.target.value; desenharUn(); };
            corpo.querySelector('#ctVoltar').onclick = function () { self.irPara('clientes'); };
            corpo.querySelector('#ctEditCli').onclick = function () { self.formCliente(c, function () { self.verCliente(id); }); };
            corpo.querySelector('#ctNovaUn').onclick = function () { self.formUnidade(null, c.id, function () { self.verCliente(id); }); };
            corpo.querySelector('#ctNovoCt').onclick = function () {
                self.formContrato({ contrato: { cliente_id: c.id, cliente_nome: c.nome, cliente_cnpj: c.cnpj }, precos: self.MODALIDADES.slice(0, 5).map(function (x) { return { modalidade: x, valor: '' }; }), unidades: [], novo: true });
            };
            corpo.querySelectorAll('[data-ct]').forEach(function (b) { b.onclick = function () { self.verContrato(Number(b.dataset.ct)); }; });
        }).catch(function (e) { corpo.innerHTML = '<p class="vazio">' + esc(e.message) + '</p>'; });
    },
    formCliente: function (c, depois) {
        var self = this, esc = Docs.esc.bind(Docs); c = c || {};
        var campoCep = function (id, val) {
            return '<label>CEP <span class="ct-cep-st" id="' + id + 'St"></span><input type="text" id="' + id + '" inputmode="numeric" maxlength="9" placeholder="00000-000" value="' + esc(val ? CtUtil.cepFmt(val) : '') + '"></label>';
        };
        var campo = function (id, rot, val, extra) { return '<label>' + rot + '<input type="text" id="' + id + '" value="' + esc(val || '') + '"' + (extra || '') + '></label>'; };
        var m = this.modal('<h2>' + (c.id ? 'Editar cliente' : 'Novo cliente') + '</h2><form class="ct-form" novalidate><div class="ct-campos">' +
            campo('cNome', 'Nome *', c.nome, ' required') + campo('cRazao', 'Razão social', c.razao_social) +
            campo('cCnpj', 'CNPJ', c.cnpj ? CtUtil.cnpjFmt(c.cnpj) : '', ' inputmode="numeric" placeholder="00.000.000/0000-00"') +
            campoCep('cCep', c.cep) + campo('cEnd', 'Endereço', c.endereco) +
            campo('cCidade', 'Cidade', c.cidade) + campo('cUf', 'UF', c.uf, ' maxlength="2"') +
            campo('cContato', 'Contato', c.contato_nome) + campo('cFone', 'Telefone', c.contato_fone) + campo('cEmail', 'E-mail', c.contato_email, ' type="email"') +
            '</div><label class="ct-full">Observações<textarea id="cObs" rows="2">' + esc(c.obs || '') + '</textarea></label>' +
            '<p class="at-login-msg" id="cMsg" role="alert"></p><div class="ct-acoes-form"><button type="button" id="cSalvar">Salvar</button></div></form>');
        m.querySelector('#cNome').focus();
        this.ligarCep(m, 'cCep', 'cEnd', 'cCidade', 'cUf');
        m.querySelector('#cSalvar').onclick = function () {
            var v = function (id) { return m.querySelector(id).value.trim(); }, msg = m.querySelector('#cMsg');
            if (!v('#cNome')) { msg.textContent = 'Informe o nome.'; return; }
            if (v('#cCnpj') && !CtUtil.cnpjValido(v('#cCnpj'))) { msg.textContent = 'CNPJ inválido. Confira os números.'; return; }
            if (v('#cUf') && !/^[A-Za-z]{2}$/.test(v('#cUf'))) { msg.textContent = 'UF deve ter 2 letras (ex.: SP).'; return; }
            if (v('#cCep') && CtUtil.soDigitos(v('#cCep')).length !== 8) { msg.textContent = 'CEP deve ter 8 números.'; return; }
            var dados = { id: c.id || null, nome: v('#cNome'), razao_social: v('#cRazao'), cnpj: CtUtil.cnpjNormal(v('#cCnpj')),
                          cep: CtUtil.soDigitos(v('#cCep')), endereco: v('#cEnd'), cidade: v('#cCidade'), uf: v('#cUf').toUpperCase(),
                          contato_nome: v('#cContato'), contato_fone: v('#cFone'), contato_email: v('#cEmail'), obs: v('#cObs') };
            ContratosDados.salvarCliente(dados).then(function (id) { m.fechar(); self.aviso('Cliente salvo.'); if (depois) depois(Number(id), dados); })
                .catch(function (e) { msg.textContent = e.message; });
        };
    },
    formUnidade: function (u, clienteId, depois) {
        var self = this, esc = Docs.esc.bind(Docs); u = u || {};
        var campoCep = function (id, val) {
            return '<label>CEP <span class="ct-cep-st" id="' + id + 'St"></span><input type="text" id="' + id + '" inputmode="numeric" maxlength="9" placeholder="00000-000" value="' + esc(val ? CtUtil.cepFmt(val) : '') + '"></label>';
        };
        var campo = function (id, rot, val, extra) { return '<label>' + rot + '<input type="text" id="' + id + '" value="' + esc(val || '') + '"' + (extra || '') + '></label>'; };
        var m = this.modal('<h2>' + (u.id ? 'Editar unidade' : 'Nova unidade') + '</h2><form class="ct-form" novalidate><div class="ct-campos">' +
            campo('uNome', 'Nome *', u.nome) + campo('uCnpj', 'CNPJ', u.cnpj ? CtUtil.cnpjFmt(u.cnpj) : '', ' inputmode="numeric"') +
            campoCep('uCep', u.cep) + campo('uEnd', 'Endereço', u.endereco) + campo('uCidade', 'Cidade', u.cidade) + campo('uUf', 'UF', u.uf, ' maxlength="2"') +
            campo('uContato', 'Contato', u.contato_nome) + campo('uFone', 'Telefone', u.contato_fone) + campo('uEmail', 'E-mail', u.contato_email) +
            '</div>' + (u.id ? '<label class="pw-check"><input type="checkbox" id="uAtivo"' + (u.ativo !== false ? ' checked' : '') + '> Unidade ativa</label>' : '') +
            '<p class="at-login-msg" id="uMsg" role="alert"></p><div class="ct-acoes-form"><button type="button" id="uSalvar">Salvar</button></div></form>');
        m.querySelector('#uNome').focus();
        this.ligarCep(m, 'uCep', 'uEnd', 'uCidade', 'uUf');
        m.querySelector('#uSalvar').onclick = function () {
            var v = function (id) { return m.querySelector(id).value.trim(); }, msg = m.querySelector('#uMsg');
            if (!v('#uNome')) { msg.textContent = 'Informe o nome.'; return; }
            if (v('#uCnpj') && !CtUtil.cnpjValido(v('#uCnpj'))) { msg.textContent = 'CNPJ inválido.'; return; }
            if (v('#uUf') && !/^[A-Za-z]{2}$/.test(v('#uUf'))) { msg.textContent = 'UF deve ter 2 letras.'; return; }
            if (v('#uCep') && CtUtil.soDigitos(v('#uCep')).length !== 8) { msg.textContent = 'CEP deve ter 8 números.'; return; }
            var at = m.querySelector('#uAtivo');
            ContratosDados.salvarUnidade({ id: u.id || null, cliente_id: clienteId, nome: v('#uNome'), cnpj: CtUtil.cnpjNormal(v('#uCnpj')), cep: CtUtil.soDigitos(v('#uCep')), endereco: v('#uEnd'),
                cidade: v('#uCidade'), uf: v('#uUf').toUpperCase(), contato_nome: v('#uContato'), contato_fone: v('#uFone'), contato_email: v('#uEmail'),
                ativo: at ? at.checked : undefined })
                .then(function () { m.fechar(); self.aviso('Unidade salva.'); if (depois) depois(); })
                .catch(function (e) { msg.textContent = e.message; });
        };
    },

    // CEP: máscara 00000-000 e, com 8 números, preenche endereço, cidade e UF
    ligarCep: function (m, idCep, idEnd, idCidade, idUf) {
        var cep = m.querySelector('#' + idCep), st = m.querySelector('#' + idCep + 'St'), ultimo = '';
        var campo = function (id) { return m.querySelector('#' + id); };
        cep.addEventListener('input', function () {
            var d = CtUtil.soDigitos(cep.value).slice(0, 8);
            cep.value = d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d;
            if (d.length !== 8) { st.textContent = ''; st.className = 'ct-cep-st'; return; }
            if (d === ultimo) return;
            ultimo = d; st.textContent = 'buscando…'; st.className = 'ct-cep-st';
            CtUtil.buscarCep(d).then(function (r) {
                if (CtUtil.soDigitos(cep.value) !== d) return;          // digitou outro CEP no meio
                if (!r) { st.textContent = 'CEP não encontrado: preencha à mão'; st.className = 'ct-cep-st erro'; return; }
                if (r.endereco) campo(idEnd).value = r.endereco;
                if (r.cidade) campo(idCidade).value = r.cidade;
                if (r.uf) campo(idUf).value = r.uf;
                st.textContent = '✓ ' + [r.cidade, r.uf].filter(Boolean).join('/'); st.className = 'ct-cep-st ok';
                var end = campo(idEnd); end.focus(); end.setSelectionRange(end.value.length, end.value.length);   // falta só o número
            });
        });
    },

    // ============================================================
    // Aba APROVAÇÕES
    // ============================================================
    telaAprovacoes: function (corpo) {
        var self = this, esc = Docs.esc.bind(Docs), ap = this.podeAprovar;
        corpo.innerHTML = '<p class="vazio">Carregando...</p>';
        Promise.all([
            ContratosDados.listarContratos({ status: 'aguardando', ordem: 'recentes', pagina: 1, porPagina: 500 }),
            ContratosDados.listarContratos({ status: 'recusado', ordem: 'recentes', pagina: 1, porPagina: 100 })
        ]).then(function (rs) {
            var ag = rs[0], rec = rs[1];
            var linha = function (k, marcar) {
                return '<tr data-id="' + k.id + '">' + (marcar ? '<td class="ct-chk"><input type="checkbox" value="' + k.id + '"></td>' : '') +
                    '<td><strong>' + esc(k.cliente_nome) + '</strong><small>' + esc(k.numero || 'sem número') + '</small></td>' +
                    '<td class="ct-nowrap">' + CtUtil.dataFmt(k.inicio) + ' → ' + CtUtil.dataFmt(k.fim) + '</td><td class="num">' + CtUtil.dinheiro(k.minimo_mensal) + '</td>' +
                    '<td class="ct-precos-resumo">' + esc(k.precos_resumo || '—') + '</td><td>' + esc(k.criado_por_nome || '—') + '</td>' +
                    (marcar === false ? '<td>' + esc(k.motivo_recusa || '') + '</td>' : '') + '</tr>';
            };
            corpo.innerHTML =
                '<section class="ct-card"><div class="ct-card-topo"><h3>Aguardando aprovação (' + ag.total + ')</h3>' +
                  (ap && ag.total ? '<label class="pw-check"><input type="checkbox" id="apTodos"> marcar todos</label><button type="button" class="ct-btn-ok" id="apAprovar" disabled>✓ Aprovar selecionados</button>' : '') + '</div>' +
                  (ap ? '' : '<p class="tag">A gestão comercial aprova estas propostas. Você pode abrir e conferir.</p>') +
                  (ag.total > ag.itens.length ? '<p class="tag">Mostrando os ' + ag.itens.length + ' mais recentes de ' + ag.total.toLocaleString('pt-BR') + '. Depois de aprovar, a lista traz os próximos.</p>' : '') +
                  (ag.total ? '<div class="ct-tabela-wrap"><table class="ct-tabela"><thead><tr>' + (ap ? '<th></th>' : '') + '<th>Cliente / nº</th><th>Vigência</th><th class="num">Mínimo</th><th>Preços</th><th>Criado por</th></tr></thead><tbody>' +
                    ag.itens.map(function (k) { return linha(k, ap); }).join('') + '</tbody></table></div>' : '<p class="vazio">Nada aguardando aprovação. 🎉</p>') +
                '</section>' +
                (rec.total ? '<section class="ct-card"><h3>Recusadas pela gestão (' + rec.total + ')</h3><p class="tag">Abra a proposta, corrija e envie de novo.</p>' +
                  '<div class="ct-tabela-wrap"><table class="ct-tabela"><thead><tr><th>Cliente / nº</th><th>Vigência</th><th class="num">Mínimo</th><th>Preços</th><th>Criado por</th><th>Motivo</th></tr></thead><tbody>' +
                  rec.itens.map(function (k) { return linha(k, false); }).join('') + '</tbody></table></div></section>' : '');
            corpo.querySelectorAll('tr[data-id]').forEach(function (tr) {
                tr.onclick = function (e) { if (e.target.closest('.ct-chk')) return; self.verContrato(Number(tr.dataset.id)); };
            });
            var btn = corpo.querySelector('#apAprovar');
            if (btn) {
                var marcados = function () { return Array.prototype.map.call(corpo.querySelectorAll('.ct-chk input:checked'), function (x) { return Number(x.value); }); };
                var atualizar = function () { var n = marcados().length; btn.disabled = !n; btn.textContent = n ? '✓ Aprovar ' + n + ' selecionado' + (n > 1 ? 's' : '') : '✓ Aprovar selecionados'; };
                corpo.querySelectorAll('.ct-chk input').forEach(function (cb) { cb.onchange = atualizar; });
                corpo.querySelector('#apTodos').onchange = function (e) { corpo.querySelectorAll('.ct-chk input').forEach(function (cb) { cb.checked = e.target.checked; }); atualizar(); };
                btn.onclick = function () {
                    var ids = marcados(); if (!ids.length || !confirm('Aprovar ' + ids.length + ' proposta(s)? Cada uma vira uma implantação para o time de Implantação.')) return;
                    btn.disabled = true;
                    ContratosDados.aprovarVarios(ids).then(function (n) { self.aviso(n + ' aprovado(s). As implantações foram criadas.'); self.irPara('aprovacoes'); }).catch(function (e) { self.erro(e); btn.disabled = false; });
                };
            }
        }).catch(function (e) { corpo.innerHTML = '<p class="vazio">' + esc(e.message) + '</p>'; });
    }
};