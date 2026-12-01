// ============================================================
// CONTRATOS — camada de dados
//   ContratosReal: Supabase (precisa do supabase/12_contratos.sql)
//   ContratosDemo: exemplos em memória (sem login), mesmas funções
// A tela usa sempre "ContratosDados", que aponta para uma das duas.
// ============================================================

// ---------- Utilidades compartilhadas (também usadas pela tela e pela importação) ----------
var CtUtil = (function () {
    function soDigitos(v) { return String(v == null ? '' : v).replace(/\D/g, ''); }
    function cnpjValido(v) {
        var d = soDigitos(v);
        if (d.length && d.length < 14) d = ('00000000000000' + d).slice(-14);
        if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
        var calc = function (n) {
            var pesos = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], s = 0;
            for (var i = 0; i < n; i++) s += Number(d[i]) * pesos[i];
            var r = s % 11; return r < 2 ? 0 : 11 - r;
        };
        return calc(12) === Number(d[12]) && calc(13) === Number(d[13]);
    }
    function cnpjNormal(v) { var d = soDigitos(v); if (!d) return ''; return d.length < 14 ? ('00000000000000' + d).slice(-14) : d; }
    function cnpjFmt(v) {
        var d = cnpjNormal(v); if (d.length !== 14) return v || '';
        return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
    }
    // "R$ 1.234,56" | "1234.56" | 1234.56 → 1234.56 (ou null)
    function valor(v) {
        if (v === null || v === undefined || v === '') return null;
        if (typeof v === 'number') return isFinite(v) ? Math.round(v * 100) / 100 : NaN;
        var s = String(v).replace(/[^0-9,.\-]/g, '');
        if (!s || s === '-') return null;
        if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
        else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
        var n = Number(s); return isFinite(n) ? Math.round(n * 100) / 100 : NaN;
    }
    // Date | número de série do Excel | "31/12/2026" | "2026-12-31" → "2026-12-31" (ou null / 'erro')
    function data(v) {
        if (v === null || v === undefined || v === '') return null;
        var d;
        if (v instanceof Date) d = v;
        else if (typeof v === 'number' || /^\d{5}(\.\d+)?$/.test(String(v).trim())) {
            d = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(v)) * 86400000);
            return d.toISOString().slice(0, 10);
        } else {
            var s = String(v).trim(), m;
            if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
            else if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/))) d = new Date(Date.UTC(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2] - 1, +m[1]));
            else return 'erro';
            if (isNaN(d)) return 'erro';
            if (m && (d.getUTCDate() !== +(s.match(/^\d{4}/) ? m[3] : m[1]))) return 'erro';   // 31/02 etc.
            return d.toISOString().slice(0, 10);
        }
        if (isNaN(d)) return 'erro';
        return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())).toISOString().slice(0, 10);
    }
    var brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
    var dec = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    // Campo de valor: "10" → "10,00", "10,5" → "10,50", "1500" → "1.500,00" (texto inválido fica como está)
    function reaisCampo(v) { var n = valor(v); return n === null ? '' : Number.isNaN(n) ? String(v) : dec.format(n); }
    function cepFmt(v) { var d = soDigitos(v); if (d && d.length < 8 && d.length >= 7) d = ('0' + d); return d.length === 8 ? d.slice(0, 5) + '-' + d.slice(5) : (v || ''); }
    // Busca o endereço pelo CEP (ViaCEP; se falhar, BrasilAPI). Devolve null se não achar.
    async function buscarCep(v) {
        var d = soDigitos(v); if (d.length !== 8) return null;
        try {
            var r = await fetch('https://viacep.com.br/ws/' + d + '/json/');
            if (r.ok) { var j = await r.json(); if (!j.erro) return { endereco: [j.logradouro, j.bairro].filter(Boolean).join(' - '), cidade: j.localidade, uf: j.uf }; else return null; }
        } catch (e) {}
        try {
            var r2 = await fetch('https://brasilapi.com.br/api/cep/v1/' + d);
            if (r2.ok) { var k = await r2.json(); return { endereco: [k.street, k.neighborhood].filter(Boolean).join(' - '), cidade: k.city, uf: k.state }; }
        } catch (e) {}
        return null;
    }
    function dinheiro(v) { return v === null || v === undefined || v === '' ? '—' : brl.format(Number(v)); }
    function dataFmt(iso) { if (!iso) return '—'; var p = String(iso).slice(0, 10).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
    function quando(iso) { if (!iso) return ''; var d = new Date(iso); return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
    function chave(t) { return String(t || '').trim().toLowerCase().replace(/\s+/g, ' ').normalize('NFD').replace(/[̀-ͯ]/g, ''); }
    // Busca por CNPJ só quando o texto é um CNPJ (números, pontos, barra e traço)
    function buscaCnpj(t) { t = String(t || '').trim(); return /^[\d.\/\-\s]{4,}$/.test(t) ? soDigitos(t) : ''; }
    function hoje() { var d = new Date(); return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())).toISOString().slice(0, 10); }
    function maisDias(n) { var d = new Date(hoje() + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
    return { soDigitos: soDigitos, cnpjValido: cnpjValido, cnpjNormal: cnpjNormal, cnpjFmt: cnpjFmt, valor: valor, data: data,
             dinheiro: dinheiro, dataFmt: dataFmt, quando: quando, chave: chave, buscaCnpj: buscaCnpj, reaisCampo: reaisCampo, cepFmt: cepFmt, buscarCep: buscarCep, hoje: hoje, maisDias: maisDias };
})();

// ============================================================
// Demonstração
// ============================================================
var ContratosDemo = (function () {
    var U = CtUtil, seq = 100, eu = { id: 'demo', nome: 'Demonstração' };
    var storages = [];
    var clientes = [], unidades = [], contratos = [], precos = [], cu = [], historico = [], anexos = {}, implantacoes = {};
    var comentarios = {};   // contrato_id → [{autor, area, tipo, texto, quando}] (acompanhamento da implantação)

    function novoId() { return ++seq; }
    function hist(id, acao, det) { historico.push({ id: novoId(), contrato_id: id, quando: new Date().toISOString(), quem_nome: eu.nome, acao: acao, detalhes: det || null }); }
    function cli(id) { return clientes.find(function (c) { return c.id === id; }); }
    function ct(id) { return contratos.find(function (c) { return c.id === id; }); }

    // dados de exemplo
    (function () {
        var base = [
            ['Rede Analytica', '11222333000181', 'SP', ['Matriz Paulista', 'Unidade ABC', 'Unidade Santos'], { RX: 8.5, TC: 45, RM: 62, US: 18, MG: 14 }, 18000, -200, 200, 'ativo'],
            ['Hospital Santa Rita', '04252011000110', 'MG', ['Hospital Santa Rita'], { RX: 9, TC: 48, RM: 65 }, 9500, -340, 25, 'ativo'],
            ['Clínica São Lucas', '33000167000101', 'SP', ['Clínica São Lucas'], { RX: 10, US: 20, MG: 15 }, 2500, -30, 335, 'aguardando'],
            ['Centro de Imagem Vale Verde', '07526557000100', 'PR', ['Vale Verde Centro', 'Vale Verde Norte'], { RX: 8, TC: 42, RM: 58, US: 17 }, 7000, -720, -15, 'ativo'],
            ['Diagnósticos Horizonte', '60701190000104', 'RJ', ['Horizonte Barra'], { TC: 50, RM: 70 }, 4000, 0, 365, 'rascunho'],
            ['Clínica Mar Azul', '45997418000153', 'SC', ['Mar Azul Itajaí', 'Mar Azul Balneário'], { RX: 9, US: 19, MG: 15 }, 3500, 30, 395, 'enviada'],
            ['Instituto Radiológico Sul', '92702067000196', 'RS', ['IRS Porto Alegre'], { RX: 7.5, TC: 40 }, 3000, -900, -170, 'encerrado']
        ];
        base.forEach(function (b, i) {
            var c = { id: novoId(), nome: b[0], razao_social: b[0] + ' Ltda.', cnpj: b[1], uf: b[2], cidade: '', contato_nome: '', contato_email: '', contato_fone: '', obs: '', criado_em: new Date().toISOString() };
            clientes.push(c);
            var ids = b[3].map(function (n) { var u = { id: novoId(), cliente_id: c.id, nome: n, cnpj: '', cidade: '', uf: b[2], endereco: '', contato_nome: '', contato_fone: '', contato_email: '', ativo: true, obs: '' }; unidades.push(u); return u.id; });
            var k = { id: novoId(), cliente_id: c.id, numero: 'CT-2026-' + String(i + 1).padStart(3, '0'), status: b[8], inicio: U.maisDias(b[6]), fim: U.maisDias(b[7]),
                      minimo_mensal: b[5], dia_vencimento: 10, reajuste: 'IPCA', forma_pagamento: 'Boleto', obs: '', motivo_recusa: null,
                      produtos: i % 3 === 0 ? ['integracao', 'router', 'worklist'] : i % 3 === 1 ? ['router'] : ['router', 'worklist'], integracao_sistema: i % 3 === 0 ? 'Tasy' : null,
                      criado_por_nome: 'Carla (comercial)', aprovado_por_nome: b[8] === 'ativo' || b[8] === 'encerrado' ? 'Fábio (financeiro)' : null,
                      criado_em: new Date().toISOString(), atualizado_em: new Date(Date.now() - i * 86400000).toISOString() };
            contratos.push(k);
            Object.keys(b[4]).forEach(function (m) { precos.push({ id: novoId(), contrato_id: k.id, modalidade: m, descricao: null, valor: b[4][m], valor_urgencia: Math.round(b[4][m] * 1.4 * 100) / 100 }); });
            ids.forEach(function (u) { cu.push({ contrato_id: k.id, unidade_id: u }); });
            historico.push({ id: novoId(), contrato_id: k.id, quando: k.atualizado_em, quem_nome: 'Carla (comercial)', acao: 'criado', detalhes: null });
            if (i === 0) comentarios[k.id] = [
                { autor: 'Arthur', area: 'implantacao', tipo: 'pendencia', texto: 'Aguardando acesso remoto ao servidor da Unidade Santos (T.I. do cliente).', quando: new Date(Date.now() - 2 * 864e5).toISOString() },
                { autor: 'Arthur', area: 'implantacao', tipo: 'nota', texto: 'Matriz Paulista e Unidade ABC com Router e Worklist funcionando. Primeiros exames recebidos.', quando: new Date(Date.now() - 3 * 864e5).toISOString() }];
            if (b[8] === 'ativo' || b[8] === 'encerrado') implantacoes[k.id] = { id: novoId(), status: i === 0 ? 'andamento' : 'concluida', itens: 7 * b[3].length, feitos: i === 0 ? 9 : 7 * b[3].length, pct: i === 0 ? Math.round(9 / 21 * 100) : 100, responsavel: i === 0 ? 'Arthur' : 'Rubens' };
            if (k.aprovado_por_nome) historico.push({ id: novoId(), contrato_id: k.id, quando: k.atualizado_em, quem_nome: k.aprovado_por_nome, acao: 'aprovado', detalhes: null });
        });
    })();

    function lista(k) {
        var c = cli(k.cliente_id), p = precos.filter(function (x) { return x.contrato_id === k.id; }).sort(function (a, b) { return a.modalidade.localeCompare(b.modalidade); });
        return Object.assign({}, k, { cliente_nome: c.nome, cliente_cnpj: c.cnpj,
            n_unidades: cu.filter(function (x) { return x.contrato_id === k.id; }).length,
            precos_resumo: p.map(function (x) { return x.modalidade + ' ' + String(x.valor.toFixed(2)).replace('.', ','); }).join(' · ') });
    }
    function filtrarContratos(o) {
        var b = U.chave(o.busca), dig = U.buscaCnpj(o.busca), hoje = U.hoje(), lim = U.maisDias(60);
        return contratos.map(lista).filter(function (k) {
            if (o.status === 'vencendo') { if (!(k.status === 'ativo' && k.fim && k.fim >= hoje && k.fim <= lim)) return false; }
            else if (o.status === 'vencidos') { if (!(k.status === 'ativo' && k.fim && k.fim < hoje)) return false; }
            else if (o.status && k.status !== o.status) return false;
            if (o.cliente_id && k.cliente_id !== o.cliente_id) return false;
            if (!b) return true;
            return U.chave(k.cliente_nome).indexOf(b) >= 0 || U.chave(k.numero).indexOf(b) >= 0 || (dig.length >= 4 && String(k.cliente_cnpj || '').indexOf(dig) >= 0);
        });
    }
    function ordenar(l, ordem) {
        var f = {
            recentes: function (a, b) { return String(b.atualizado_em).localeCompare(String(a.atualizado_em)); },
            cliente: function (a, b) { return a.cliente_nome.localeCompare(b.cliente_nome); },
            vencimento: function (a, b) { return String(a.fim || '9999').localeCompare(String(b.fim || '9999')); },
            valor: function (a, b) { return (b.minimo_mensal || 0) - (a.minimo_mensal || 0); }
        }[ordem || 'recentes'];
        return l.sort(f);
    }
    function pagina(l, o) { var pp = o.porPagina || 50, pg = o.pagina || 1; return { itens: l.slice((pg - 1) * pp, pg * pp), total: l.length }; }
    function erro(m) { return Promise.reject(new Error(m)); }
    function pendDemo(l) { for (var k = 0; k < l.length; k++) { if (l[k].tipo === 'resolvido') return null; if (l[k].tipo === 'pendencia') return { texto: l[k].texto, desde: l[k].quando, autor: l[k].autor }; } return null; }
    // Na aprovação, o time de Implantação recebe a implantação (na demonstração, só fica registrado aqui)
    function criarImplantacao(k) {
        if (implantacoes[k.id]) return;
        var n = Math.max(1, cu.filter(function (x) { return x.contrato_id === k.id; }).length);
        implantacoes[k.id] = { id: novoId(), status: 'planejada', itens: 7 * n, feitos: 0, pct: 0, responsavel: null, criado_em: new Date().toISOString() };
    }

    return {
        demo: true,
        definirUsuario: function (p) { if (p) eu = p; },
        resumo: function () {
            var hoje = U.hoje(), lim = U.maisDias(60), at = contratos.filter(function (k) { return k.status === 'ativo'; });
            return Promise.resolve({
                ativos: at.length, minimo_total: at.reduce(function (s, k) { return s + (k.minimo_mensal || 0); }, 0),
                aguardando: contratos.filter(function (k) { return k.status === 'aguardando'; }).length,
                enviadas: contratos.filter(function (k) { return k.status === 'enviada'; }).length,
                perdidas: contratos.filter(function (k) { return k.status === 'perdida'; }).length,
                vencendo: at.filter(function (k) { return k.fim && k.fim >= hoje && k.fim <= lim; }).length,
                vencidos: at.filter(function (k) { return k.fim && k.fim < hoje; }).length,
                clientes: clientes.length, unidades: unidades.filter(function (u) { return u.ativo; }).length,
                rascunhos: contratos.filter(function (k) { return k.status === 'rascunho' || k.status === 'recusado'; }).length
            });
        },
        listarContratos: function (o) { return Promise.resolve(pagina(ordenar(filtrarContratos(o || {}), (o || {}).ordem), o || {})); },
        obterContrato: function (id) {
            var k = ct(id); if (!k) return erro('Contrato não encontrado.');
            return Promise.resolve({
                contrato: lista(k),
                precos: precos.filter(function (x) { return x.contrato_id === id; }).sort(function (a, b) { return a.modalidade.localeCompare(b.modalidade); }),
                unidades: cu.filter(function (x) { return x.contrato_id === id; }).map(function (x) { return unidades.find(function (u) { return u.id === x.unidade_id; }); }),
                historico: historico.filter(function (h) { return h.contrato_id === id; }).sort(function (a, b) { return b.id - a.id; }),
                implantacao: implantacoes[id] ? Object.assign({}, implantacoes[id], { pendencia: pendDemo(comentarios[id] || []) }) : null
            });
        },
        salvarContrato: function (d) {
            if (!cli(Number(d.cliente_id))) return erro('Escolha o cliente do contrato.');
            if (d.numero && contratos.some(function (k) { return k.id !== Number(d.id) && U.chave(k.numero) === U.chave(d.numero); })) return erro('Já existe um contrato com o número ' + d.numero + '.');
            var k = d.id ? ct(Number(d.id)) : null, novo = !k;
            if (novo) { k = { id: novoId(), criado_por_nome: eu.nome, criado_em: new Date().toISOString() }; contratos.push(k); }
            var status = d.ativar ? 'ativo' : d.enviar ? 'aguardando' : d.enviar_cliente ? 'enviada' : novo ? 'rascunho' : k.status;
            Object.assign(k, { cliente_id: Number(d.cliente_id), numero: d.numero || null, inicio: d.inicio || null, fim: d.fim || null,
                minimo_mensal: U.valor(d.minimo_mensal), dia_vencimento: d.dia_vencimento ? Number(d.dia_vencimento) : null,
                reajuste: d.reajuste || null, forma_pagamento: d.forma_pagamento || null, obs: d.obs || null, status: status, atualizado_em: new Date().toISOString() });
            if (d.produtos) { k.produtos = d.produtos.slice(); k.integracao_sistema = d.produtos.indexOf('integracao') >= 0 ? (d.integracao_sistema || null) : null; }
            if ('armazenamento' in d) { k.armazenamento = d.armazenamento || null; k.armazenamento_capacidade = d.armazenamento_capacidade || null; k.armazenamento_guarda = d.armazenamento_guarda || null; k.armazenamento_obs = d.armazenamento_obs || null; }
            if (status === 'ativo' && !k.aprovado_por_nome) k.aprovado_por_nome = eu.nome;
            precos = precos.filter(function (x) { return x.contrato_id !== k.id; });
            (d.precos || []).forEach(function (p) { if (p.modalidade && U.valor(p.valor) !== null) precos.push({ id: novoId(), contrato_id: k.id, modalidade: p.modalidade, descricao: p.descricao || null, valor: U.valor(p.valor), valor_urgencia: U.valor(p.valor_urgencia) }); });
            cu = cu.filter(function (x) { return x.contrato_id !== k.id; });
            (d.unidades || []).forEach(function (u) { cu.push({ contrato_id: k.id, unidade_id: Number(u) }); });
            hist(k.id, novo ? 'criado' : 'editado');
            if (status === 'enviada') hist(k.id, 'proposta enviada ao cliente');
            if (status === 'aguardando') hist(k.id, 'cliente aceitou · enviado para aprovação');
            if (status === 'ativo') { hist(k.id, 'aprovado'); criarImplantacao(k); }
            return Promise.resolve(k.id);
        },
        acao: function (id, acao, motivo) {
            var k = ct(id); if (!k) return erro('Contrato não encontrado.');
            var regras = { enviar_cliente: [['rascunho', 'recusado'], 'enviada', 'proposta enviada ao cliente'],
                           enviar: [['rascunho', 'enviada', 'recusado'], 'aguardando', 'cliente aceitou · enviado para aprovação'],
                           cliente_recusou: [['enviada', 'rascunho'], 'perdida', 'cliente recusou a proposta'], reabrir: [['perdida'], 'rascunho', 'proposta reaberta'],
                           aprovar: [['aguardando'], 'ativo', 'aprovado'], recusar: [['aguardando'], 'recusado', 'recusado pela gestão'],
                           encerrar: [['ativo'], 'encerrado', 'encerrado'], reativar: [['encerrado'], 'ativo', 'reativado'] };
            if (acao === 'excluir') {
                if (['rascunho', 'recusado', 'perdida'].indexOf(k.status) < 0) return erro('Só proposta em rascunho, recusada ou perdida pode ser excluída.');
                contratos = contratos.filter(function (x) { return x.id !== id; }); return Promise.resolve();
            }
            var r = regras[acao]; if (!r) return erro('Ação desconhecida.');
            if (r[0].indexOf(k.status) < 0) return erro('Esta ação não vale para um contrato ' + k.status + '.');
            if (acao === 'recusar' && !String(motivo || '').trim()) return erro('Informe o motivo da recusa.');
            k.status = r[1]; k.atualizado_em = new Date().toISOString();
            if (acao === 'recusar' || acao === 'cliente_recusou') k.motivo_recusa = motivo || null;
            if (acao === 'aprovar') { k.aprovado_por_nome = eu.nome; criarImplantacao(k); }
            hist(id, r[2], motivo ? { motivo: motivo } : null);
            return Promise.resolve();
        },
        implantacaoParaApagar: function (id) {
            var im = implantacoes[id]; return Promise.resolve(im ? { id: im.id, status: im.status, responsavel: im.responsavel, feitos: im.feitos } : null);
        },
        apagar: function (id, comImplantacao) {
            if (!ct(id)) return erro('Contrato não encontrado.');
            contratos = contratos.filter(function (x) { return x.id !== id; });
            precos = precos.filter(function (x) { return x.contrato_id !== id; });
            cu = cu.filter(function (x) { return x.contrato_id !== id; });
            delete implantacoes[id];
            return Promise.resolve();
        },
        aprovarVarios: function (ids) {
            var n = 0; ids.forEach(function (i) { var k = ct(i); if (k && k.status === 'aguardando') { k.status = 'ativo'; k.aprovado_por_nome = eu.nome; hist(i, 'aprovado'); criarImplantacao(k); n++; } });
            return Promise.resolve(n);
        },
        listarClientes: function (o) {
            o = o || {}; var b = U.chave(o.busca), dig = U.buscaCnpj(o.busca);
            var l = clientes.filter(function (c) { return !b || U.chave(c.nome).indexOf(b) >= 0 || U.chave(c.razao_social).indexOf(b) >= 0 || (dig.length >= 4 && String(c.cnpj || '').indexOf(dig) >= 0); })
                .map(function (c) { return Object.assign({}, c, {
                    n_unidades: unidades.filter(function (u) { return u.cliente_id === c.id && u.ativo; }).length,
                    n_contratos_ativos: contratos.filter(function (k) { return k.cliente_id === c.id && k.status === 'ativo'; }).length,
                    n_contratos: contratos.filter(function (k) { return k.cliente_id === c.id; }).length }); })
                .sort(function (a, b2) { return a.nome.localeCompare(b2.nome); });
            return Promise.resolve(pagina(l, o));
        },
        buscarClientes: function (t) {
            var b = U.chave(t), dig = U.buscaCnpj(t);
            return Promise.resolve(clientes.filter(function (c) { return !b || U.chave(c.nome).indexOf(b) >= 0 || (dig.length >= 4 && String(c.cnpj || '').indexOf(dig) >= 0); }).slice(0, 20));
        },
        obterCliente: function (id) {
            var c = cli(id); if (!c) return erro('Cliente não encontrado.');
            return Promise.resolve({ cliente: c, unidades: unidades.filter(function (u) { return u.cliente_id === id; }).sort(function (a, b) { return a.nome.localeCompare(b.nome); }),
                                     contratos: contratos.filter(function (k) { return k.cliente_id === id; }).map(lista) });
        },
        storagesDoCliente: function (cliId, ctId) {
            var unis = unidades.filter(function (u) { return u.cliente_id === cliId && u.ativo !== false && (!ctId || cu.some(function (x) { return x.contrato_id === ctId && x.unidade_id === u.id; })); });
            return Promise.resolve({
                storages: storages.filter(function (s) { return s.cliente_id === cliId; }).map(function (s) {
                    return { id: s.id, nome: s.nome, url: s.url, unidades: unidades.filter(function (u) { return u.pacs_storage_id === s.id; }).map(function (u) { return u.id; }) };
                }),
                unidades: unis.map(function (u) { return { id: u.id, nome: u.nome, storage_id: u.pacs_storage_id || null }; })
            });
        },
        salvarStorages: function (cliId, p) {
            storages = storages.filter(function (s) { return !(s.cliente_id === cliId && (p.apagar || []).indexOf(s.id) >= 0); });
            unidades.forEach(function (u) { if (u.cliente_id === cliId && (p.escopo || []).indexOf(u.id) >= 0) u.pacs_storage_id = null; });
            (p.storages || []).forEach(function (x, n) {
                var url = String(x.url || '').trim(); if (!url && !String(x.nome || '').trim()) return;
                if (!url) throw new Error('Informe a URL do storage "' + x.nome + '".');
                if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
                var s = x.id ? storages.find(function (o) { return o.id === x.id; }) : null;
                if (!s) { s = { id: novoId(), cliente_id: cliId }; storages.push(s); }
                s.nome = String(x.nome || '').trim() || 'Storage ' + (n + 1); s.url = url;
                (x.unidades || []).forEach(function (id) { var u = unidades.find(function (o) { return o.id === id && o.cliente_id === cliId; }); if (u) u.pacs_storage_id = s.id; });
            });
            return this.storagesDoCliente(cliId);
        },
        unidadePorCnpj: function (cnpj) {
            var d = U.soDigitos(cnpj), u = unidades.find(function (x) { return x.cnpj === d; });
            return Promise.resolve(u ? Object.assign({}, u, { cliente: cli(u.cliente_id) }) : null);
        },
        unidadesDoCliente: function (id) { return Promise.resolve(unidades.filter(function (u) { return u.cliente_id === id && u.ativo; }).sort(function (a, b) { return a.nome.localeCompare(b.nome); })); },
        salvarCliente: function (d) {
            if (!String(d.nome || '').trim()) return erro('Informe o nome do cliente.');
            var cn = U.cnpjNormal(d.cnpj);
            if (cn && !U.cnpjValido(cn)) return erro('CNPJ inválido: ' + d.cnpj);
            if (cn && clientes.some(function (c) { return c.cnpj === cn && c.id !== Number(d.id); })) return erro('Já existe um cliente com este CNPJ.');
            var c = d.id ? cli(Number(d.id)) : null;
            if (!c) { c = { id: novoId(), criado_em: new Date().toISOString() }; clientes.push(c); }
            Object.assign(c, { nome: d.nome.trim(), razao_social: d.razao_social || '', cnpj: cn || null, cep: U.soDigitos(d.cep) || null, endereco: d.endereco || '', cidade: d.cidade || '', uf: (d.uf || '').toUpperCase(),
                               contato_nome: d.contato_nome || '', contato_email: d.contato_email || '', contato_fone: d.contato_fone || '', obs: d.obs || '' });
            return Promise.resolve(c.id);
        },
        salvarUnidade: function (d) {
            if (!String(d.nome || '').trim()) return erro('Informe o nome da unidade.');
            var u = d.id ? unidades.find(function (x) { return x.id === Number(d.id); }) : null;
            var cid = u ? u.cliente_id : Number(d.cliente_id);
            if (unidades.some(function (x) { return x.cliente_id === cid && x.id !== (u && u.id) && U.chave(x.nome) === U.chave(d.nome); })) return erro('Este cliente já tem uma unidade com esse nome.');
            if (!u) { u = { id: novoId(), cliente_id: cid, ativo: true }; unidades.push(u); }
            Object.assign(u, { nome: d.nome.trim(), cnpj: U.cnpjNormal(d.cnpj) || null, cep: U.soDigitos(d.cep) || null, endereco: d.endereco || '', cidade: d.cidade || '', uf: (d.uf || '').toUpperCase(),
                               contato_nome: d.contato_nome || '', contato_fone: d.contato_fone || '', contato_email: d.contato_email || '', obs: d.obs || '' });
            if (d.ativo !== undefined) u.ativo = !!d.ativo;
            return Promise.resolve(u.id);
        },
        importarClientes: function (linhas) {
            var r = { clientes_novos: 0, clientes_atualizados: 0, unidades_novas: 0, unidades_atualizadas: 0, erros: [] };
            linhas.forEach(function (l) {
                var cn = U.cnpjNormal(l.cliente_cnpj);
                var c = (cn && clientes.find(function (x) { return x.cnpj === cn; })) || clientes.find(function (x) { return U.chave(x.nome) === U.chave(l.cliente_nome); });
                if (!c) { c = { id: novoId(), nome: l.cliente_nome, razao_social: l.razao_social || '', cnpj: cn || null, uf: '', cidade: '' }; clientes.push(c); r.clientes_novos++; }
                if (!l.unidade_nome) return;
                var u = unidades.find(function (x) { return x.cliente_id === c.id && U.chave(x.nome) === U.chave(l.unidade_nome); });
                if (u) r.unidades_atualizadas++; else { u = { id: novoId(), cliente_id: c.id, nome: l.unidade_nome, ativo: true }; unidades.push(u); r.unidades_novas++; }
                ['cep', 'endereco', 'cidade', 'contato_nome', 'contato_fone', 'contato_email'].forEach(function (k) { if (l[k]) u[k] = l[k]; });
                if (l.uf) u.uf = String(l.uf).toUpperCase();
                if (l.unidade_cnpj) u.cnpj = U.cnpjNormal(l.unidade_cnpj);
            });
            return Promise.resolve(r);
        },
        importarContratos: function (linhas) {
            var r = { contratos_novos: 0, contratos_atualizados: 0, unidades_criadas: 0, ids: [], erros: [] };
            linhas.forEach(function (l) {
                var cn = U.cnpjNormal(l.cliente_cnpj);
                var c = (cn && clientes.find(function (x) { return x.cnpj === cn; })) || (l.cliente_nome && clientes.find(function (x) { return U.chave(x.nome) === U.chave(l.cliente_nome); }));
                if (!c) { if (!l.cliente_nome) { r.erros.push({ linha: l.linha, erro: 'Cliente não encontrado (importe os clientes primeiro ou informe o nome).' }); return; }
                          c = { id: novoId(), nome: l.cliente_nome, cnpj: cn || null }; clientes.push(c); }
                var k = l.numero && contratos.find(function (x) { return U.chave(x.numero) === U.chave(l.numero); });
                if (k && (k.status === 'ativo' || k.status === 'encerrado') && eu.papel === 'comercial') { r.erros.push({ linha: l.linha, erro: 'Contrato ' + l.numero + ' já está ' + k.status + '; só o financeiro pode alterar.' }); return; }
                if (!k) { k = { id: novoId(), status: 'aguardando', criado_por_nome: eu.nome, criado_em: new Date().toISOString() }; contratos.push(k); r.contratos_novos++; hist(k.id, 'importado da planilha', { linha: l.linha }); }
                else { r.contratos_atualizados++; if (k.status === 'rascunho' || k.status === 'recusado') k.status = 'aguardando'; hist(k.id, 'atualizado pela planilha', { linha: l.linha }); }
                Object.assign(k, { cliente_id: c.id, numero: l.numero || k.numero || null, atualizado_em: new Date().toISOString() });
                ['inicio', 'fim', 'reajuste', 'forma_pagamento', 'obs', 'integracao_sistema'].forEach(function (f) { if (l[f]) k[f] = l[f]; });
                if (l.produtos) { var pt = U.chave(l.produtos), pr = []; if (/router/.test(pt)) pr.push('router'); if (/(worklist|work list|integra)/.test(pt)) pr.push('worklist'); if (/integra/.test(pt)) pr.push('integracao'); k.produtos = pr; }
                if (l.minimo_mensal !== null && l.minimo_mensal !== undefined && l.minimo_mensal !== '') k.minimo_mensal = U.valor(l.minimo_mensal);
                if (l.dia_vencimento) k.dia_vencimento = Number(U.soDigitos(l.dia_vencimento)) || null;
                Object.keys(l.precos || {}).forEach(function (m) {
                    precos = precos.filter(function (x) { return !(x.contrato_id === k.id && U.chave(x.modalidade) === U.chave(m) && !x.descricao); });
                    precos.push({ id: novoId(), contrato_id: k.id, modalidade: m.toUpperCase(), descricao: null, valor: U.valor(l.precos[m]), valor_urgencia: null });
                });
                (l.unidades || []).forEach(function (n) {
                    var u = unidades.find(function (x) { return x.cliente_id === c.id && U.chave(x.nome) === U.chave(n); });
                    if (!u) { u = { id: novoId(), cliente_id: c.id, nome: n, ativo: true }; unidades.push(u); r.unidades_criadas++; }
                    if (!cu.some(function (x) { return x.contrato_id === k.id && x.unidade_id === u.id; })) cu.push({ contrato_id: k.id, unidade_id: u.id });
                });
                r.ids.push(k.id);
            });
            return Promise.resolve(r);
        },
        acompanhamento: function (id) {
            var im = implantacoes[id]; if (!im) return Promise.resolve(null);
            var itens = ['Router instalado', 'Worklist configurado', 'SQL Server instalado', 'Cabeçalho e rodapé configurados', 'Usuários criados', 'Treinamento realizado', 'Primeiro exame recebido'];
            var uns = cu.filter(function (x) { return x.contrato_id === id; }).map(function (x) { return unidades.find(function (u) { return u.id === x.unidade_id; }); });
            var feitos = im.feitos;
            return Promise.resolve(Object.assign({}, im, { pendencia: pendDemo(comentarios[id] || []), comentarios: comentarios[id] || [],
                unidades: uns.map(function (u) { return { nome: u.nome, itens: itens.map(function (t) { var f = feitos-- > 0; return { titulo: t, feito: f, feito_por: f ? (im.responsavel || 'Arthur') : null, feito_em: f ? new Date().toISOString() : null }; }) }; }) }));
        },
        comentar: function (contratoId, implId, texto, tipo) {
            (comentarios[contratoId] = comentarios[contratoId] || []).unshift({ autor: eu.nome, area: 'comercial', tipo: tipo || 'nota', texto: texto, quando: new Date().toISOString() });
            return Promise.resolve();
        },
        listarAnexos: function (id) { return Promise.resolve(anexos[id] || []); },
        enviarAnexo: function (id, arquivo) {
            (anexos[id] = anexos[id] || []).push({ nome: arquivo.name, path: id + '/' + arquivo.name, tamanho: arquivo.size, url: URL.createObjectURL(arquivo), criado: new Date().toISOString() });
            hist(id, 'anexo enviado', { arquivo: arquivo.name });
            return Promise.resolve();
        },
        linkAnexo: function (path) {
            var id = Number(path.split('/')[0]), a = (anexos[id] || []).find(function (x) { return x.path === path; });
            return Promise.resolve(a ? a.url : null);
        }
    };
})();

// ============================================================
// Supabase
// ============================================================
var ContratosReal = (function () {
    var U = CtUtil;
    function cli() { return Auth.cliente(); }
    function falha(r) {
        var m = (r.error && r.error.message) || 'Erro desconhecido';
        if (/Could not find the function|schema cache|does not exist/i.test(m)) m = 'Falta rodar o supabase/12_contratos.sql.';
        else if (/permission denied|row-level security/i.test(m)) m = 'Sem permissão para isso.';
        return new Error(m);
    }
    async function rpc(nome, args) { var r = await cli().rpc(nome, args); if (r.error) throw falha(r); return r.data; }
    function limparBusca(t) { return String(t || '').replace(/[%,()*\\"'.:]/g, ' ').replace(/\s+/g, ' ').trim(); }

    return {
        demo: false,
        definirUsuario: function () {},
        iniciar: async function () { return rpc('resumo_contratos'); },     // também confere se o 12 foi rodado
        resumo: function () { return rpc('resumo_contratos'); },

        listarContratos: async function (o) {
            o = o || {}; var pp = o.porPagina || 50, pg = o.pagina || 1;
            var q = cli().from('contratos_lista').select('*', { count: 'exact' });
            var b = limparBusca(o.busca), dig = U.buscaCnpj(o.busca);
            if (b) q = q.or('cliente_nome.ilike.%' + b + '%,numero.ilike.%' + b + '%' + (dig.length >= 4 ? ',cliente_cnpj.ilike.%' + dig + '%' : ''));
            if (o.status === 'vencendo') q = q.eq('status', 'ativo').gte('fim', U.hoje()).lte('fim', U.maisDias(60));
            else if (o.status === 'vencidos') q = q.eq('status', 'ativo').lt('fim', U.hoje());
            else if (o.status) q = q.eq('status', o.status);
            if (o.cliente_id) q = q.eq('cliente_id', o.cliente_id);
            var ord = { recentes: ['atualizado_em', false], cliente: ['cliente_nome', true], vencimento: ['fim', true], valor: ['minimo_mensal', false] }[o.ordem || 'recentes'];
            q = q.order(ord[0], { ascending: ord[1], nullsFirst: false }).order('id', { ascending: false }).range((pg - 1) * pp, pg * pp - 1);
            var r = await q; if (r.error) throw falha(r);
            return { itens: r.data || [], total: r.count || 0 };
        },
        obterContrato: async function (id) {
            var rs = await Promise.all([
                cli().from('contratos_lista').select('*').eq('id', id).maybeSingle(),
                cli().from('contrato_precos').select('*').eq('contrato_id', id).order('modalidade'),
                cli().from('contrato_unidades').select('unidade_id, unidades(*)').eq('contrato_id', id),
                cli().from('contrato_historico').select('*').eq('contrato_id', id).order('id', { ascending: false }).limit(200)
            ]);
            rs.forEach(function (r) { if (r.error) throw falha(r); });
            if (!rs[0].data) throw new Error('Contrato não encontrado.');
            var impl = null;
            try { var ri = await cli().rpc('implantacao_do_contrato', { p_contrato: id }); if (!ri.error) impl = ri.data; } catch (e) {}
            return { contrato: rs[0].data, precos: rs[1].data || [], implantacao: impl,
                     unidades: (rs[2].data || []).map(function (x) { return x.unidades; }).filter(Boolean).sort(function (a, b) { return a.nome.localeCompare(b.nome); }),
                     historico: rs[3].data || [] };
        },
        salvarContrato: function (d) { return rpc('salvar_contrato', { p: d }); },
        acao: function (id, acao, motivo) { return rpc('acao_contrato', { p_id: id, p_acao: acao, p_motivo: motivo || null }); },
        aprovarVarios: function (ids) { return rpc('aprovar_contratos', { p_ids: ids }); },
        implantacaoParaApagar: async function (id) {
            var r = await cli().rpc('implantacao_para_apagar', { p_id: id });
            if (r.error) { if (/implantacao_para_apagar|schema cache/i.test(r.error.message)) throw new Error('Falta rodar o supabase/17_apagar_contrato.sql.'); throw falha(r); }
            return r.data;
        },
        apagar: async function (id, comImplantacao) {
            var r = await cli().rpc('apagar_contrato', { p_id: id, p_com_implantacao: !!comImplantacao });
            if (r.error) { if (/apagar_contrato|schema cache/i.test(r.error.message)) throw new Error('Falta rodar o supabase/17_apagar_contrato.sql.'); throw falha(r); }
        },

        listarClientes: async function (o) {
            o = o || {}; var pp = o.porPagina || 50, pg = o.pagina || 1;
            var q = cli().from('clientes_lista').select('*', { count: 'exact' });
            var b = limparBusca(o.busca), dig = U.buscaCnpj(o.busca);
            if (b) q = q.or('nome.ilike.%' + b + '%,razao_social.ilike.%' + b + '%' + (dig.length >= 4 ? ',cnpj.ilike.%' + dig + '%' : ''));
            var r = await q.order('nome').range((pg - 1) * pp, pg * pp - 1);
            if (r.error) throw falha(r);
            return { itens: r.data || [], total: r.count || 0 };
        },
        buscarClientes: async function (t) {
            var q = cli().from('clientes').select('id, nome, cnpj, razao_social');
            var b = limparBusca(t), dig = U.buscaCnpj(t);
            if (b) q = q.or('nome.ilike.%' + b + '%,razao_social.ilike.%' + b + '%' + (dig.length >= 4 ? ',cnpj.ilike.%' + dig + '%' : ''));
            var r = await q.order('nome').limit(20); if (r.error) throw falha(r); return r.data || [];
        },
        obterCliente: async function (id) {
            var rs = await Promise.all([
                cli().from('clientes').select('*').eq('id', id).maybeSingle(),
                cli().from('unidades').select('*').eq('cliente_id', id).order('nome').limit(5000),
                cli().from('contratos_lista').select('*').eq('cliente_id', id).order('atualizado_em', { ascending: false }).limit(500)
            ]);
            rs.forEach(function (r) { if (r.error) throw falha(r); });
            if (!rs[0].data) throw new Error('Cliente não encontrado.');
            return { cliente: rs[0].data, unidades: rs[1].data || [], contratos: rs[2].data || [] };
        },
        storagesDoCliente: async function (cliId, ctId) {
            var r = await cli().rpc('storages_do_cliente', { p_cliente: cliId, p_contrato: ctId || null });
            if (r.error) throw /storages_do_cliente|schema cache/i.test(r.error.message) ? new Error('Falta rodar o supabase/23_storages_pacs.sql.') : falha(r);
            return r.data || { storages: [], unidades: [] };
        },
        salvarStorages: async function (cliId, p) {
            var r = await cli().rpc('salvar_storages', { p_cliente: cliId, p: p });
            if (r.error) throw /salvar_storages|schema cache/i.test(r.error.message) ? new Error('Falta rodar o supabase/23_storages_pacs.sql.') : falha(r);
            return r.data;
        },
        unidadePorCnpj: async function (cnpj) {
            var d = U.soDigitos(cnpj); if (d.length !== 14) return null;
            var r = await cli().from('unidades').select('id, nome, cnpj, cliente_id, ativo, clientes(id, nome, cnpj)').eq('cnpj', d).order('ativo', { ascending: false }).limit(1);
            if (r.error) throw falha(r);
            var u = (r.data || [])[0]; if (!u) return null;
            u.cliente = u.clientes; delete u.clientes; return u;
        },
        unidadesDoCliente: async function (id) {
            var r = await cli().from('unidades').select('*').eq('cliente_id', id).eq('ativo', true).order('nome').limit(5000);
            if (r.error) throw falha(r); return r.data || [];
        },
        salvarCliente: function (d) { return rpc('salvar_cliente', { p: d }); },
        salvarUnidade: function (d) { return rpc('salvar_unidade', { p: d }); },
        importarClientes: function (linhas) { return rpc('importar_clientes', { p_linhas: linhas }); },
        importarContratos: function (linhas) { return rpc('importar_contratos', { p_linhas: linhas }); },

        acompanhamento: async function (id) {
            var r = await cli().rpc('acompanhamento_do_contrato', { p_contrato: id });
            if (r.error) throw /acompanhamento_do_contrato|schema cache/i.test(r.error.message) ? new Error('Falta rodar o supabase/14_acompanhamento_implantacao.sql.') : falha(r);
            if (!r.data) return null;
            var d = r.data;
            d.comentarios = (d.comentarios || []).map(function (c) { return { autor: c.autor, area: c.area, tipo: c.tipo, texto: c.texto, quando: c.quando }; });
            return d;
        },
        comentar: function (contratoId, implId, texto, tipo) { return rpc('comentar_implantacao', { p_impl: implId, p_texto: texto, p_tipo: tipo || 'nota' }); },
        listarAnexos: async function (id) {
            var r = await cli().storage.from('contratos').list(String(id), { limit: 100, sortBy: { column: 'created_at', order: 'desc' } });
            if (r.error) { if (/not found/i.test(r.error.message)) return []; throw falha(r); }
            return (r.data || []).filter(function (f) { return f.name && f.id; }).map(function (f) {
                return { nome: f.name.replace(/^\d{13}-/, ''), path: id + '/' + f.name, tamanho: f.metadata && f.metadata.size, criado: f.created_at };
            });
        },
        enviarAnexo: async function (id, arquivo) {
            var tipos = ['application/pdf', 'image/png', 'image/jpeg'];
            if (tipos.indexOf(arquivo.type) < 0) throw new Error('Envie PDF, PNG ou JPG.');
            if (arquivo.size > 15 * 1024 * 1024) throw new Error('O arquivo passa de 15 MB.');
            var nome = Date.now() + '-' + arquivo.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.\-]+/g, '_').slice(-80);
            var r = await cli().storage.from('contratos').upload(id + '/' + nome, arquivo, { contentType: arquivo.type, upsert: false });
            if (r.error) throw new Error(/bucket not found/i.test(r.error.message) ? 'Falta rodar o supabase/12_contratos.sql.' : 'Não foi possível enviar: ' + r.error.message);
        },
        linkAnexo: async function (path) {
            var r = await cli().storage.from('contratos').createSignedUrl(path, 600);
            if (r.error) throw falha(r); return r.data.signedUrl;
        }
    };
})();

var ContratosDados = ContratosDemo;