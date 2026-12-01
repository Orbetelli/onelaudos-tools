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