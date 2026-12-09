// ========================================
// INÍCIO — painel com todas as seções e o que cada uma faz
// Para incluir uma nova aba aqui: adicione um item em Home.grupos
// ========================================
const Home = {
    grupos: [
        { titulo: 'Atendimento', itens: [
            { rota: 'atendimento', icone: '💬', titulo: 'Atendimento (chamados)',
              descricao: 'Fila de chamados do WhatsApp estilo Chatwoot: o cliente chama, recebe a mensagem automática e o chamado cai na fila para a equipe pegar. Em demonstração.',
              topicos: ['Seus chamados', 'Fila', 'Chat', 'Mensagem automática'], pronto: false },
            { rota: 'implantacao', icone: '🏗', titulo: 'Implantação',
              descricao: 'Implantações com checklist por unidade, em tempo real. Contratos aprovados pelo comercial chegam aqui sozinhos, com aviso no menu. Botão para chamar o cliente no WhatsApp.',
              topicos: ['Checklist por unidade', 'Novas do comercial', 'Chamar cliente', 'Cadastro em lote'], pronto: true },
            { rota: 'contratos', icone: '📑', titulo: 'Contratos (comercial e financeiro)',
              descricao: 'Contratos dos clientes: o que foi contratado, preço por exame, mínimo mensal, unidades e anexos. O comercial cadastra, o financeiro aprova. Importa planilhas do Excel.',
              topicos: ['Contratos', 'Clientes e unidades', 'Aprovações', 'Importar Excel'], pronto: true },
            { rota: 'guia', icone: '📘', titulo: 'Guia rápido',
              descricao: 'Triagem do Suporte Médico: o que fazer em cada situação, quem acionar e como priorizar os chamados.',
              topicos: ['Exames não sobem', 'Troca de senha', 'Falha no login', 'Quem acionar?'], pronto: true },
            { rota: 'suporte', icone: '🧭', titulo: 'Sup 1 e Sup 2',
              descricao: 'Como o atendimento se divide: o que o Nível 1 resolve dentro do portal e o que sobe para o Nível 2 (T.I. e Mobile).',
              topicos: ['Nível 1', 'Nível 2', 'Qual nível?', 'Antes de escalar'], pronto: true },
            { rota: 'diagnostico', icone: '🌐', titulo: 'Diagnóstico de rede',
              descricao: 'Descubra onde está o problema de internet, Router ou Worklist com um passo a passo guiado, comandos prontos, teste do navegador e resumo para o chamado.',
              topicos: ['Passo a passo', 'Comandos', 'Teste do navegador', 'Resumo do chamado'], pronto: true }
        ]},
        { titulo: 'Ferramentas', itens: [
            { rota: 'senhas', icone: '🔑', titulo: 'Gerador de senhas',
              descricao: 'Cria senhas temporárias no padrão Onelaudos, uma a uma ou em lote, já com a mensagem de boas-vindas pronta para enviar.',
              topicos: ['Geral e implantação', 'Importar CSV/Excel', 'Exportar', 'Mensagem pronta'], pronto: true },
            { rota: 'assinatura', icone: '✍️', titulo: 'Gerador de assinatura',
              descricao: 'Monta a assinatura do médico a partir de uma imagem: remove o fundo, ajusta o contraste e acrescenta nome, registro e RQE.',
              topicos: ['Remover fundo', 'Assinatura dupla', 'Arrastar para posicionar', 'Baixar PNG'], pronto: true },
            { rota: 'gerar-dicom', icone: '🩻', titulo: 'Gerar DICOM de teste',
              descricao: 'Cria um arquivo .dcm com imagem padrão e dados fictícios para testar o envio ao PACS ou ao Router, sem usar exame de paciente.',
              topicos: ['Arquivo .dcm', 'Accession Number', 'Study Instance UID', 'Modalidade'], pronto: true },
            { rota: 'validador-xml', icone: '🧾', titulo: 'Validador de XML',
              descricao: 'Confere se o XML está bem-formado e encontra problemas de encoding e acentuação (UTF-8, ISO-8859-1, Ã£ no lugar de ã).',
              topicos: ['XML bem-formado', 'Encoding UTF-8', 'Acentuação corrompida', 'Cópia corrigida'], pronto: true },
            { rota: 'logo-unidade', icone: '🖼️', titulo: 'Logo da unidade',
              descricao: 'Gera a logo no padrão 200 × 200 do painel da unidade: importa a logo que a unidade já tem ou cria uma simples com o nome ou as iniciais.',
              topicos: ['200 × 200', 'Importar logo', 'Fundo transparente', 'Iniciais'], pronto: true }
        ]},
        { titulo: 'Documentação', itens: [
            { rota: 'portal', icone: '🖥️', titulo: 'Portal (tutorial)',
              descricao: 'Tutorial do portal Onelaudos: permissões de usuário e o que cada uma faz, mais vídeos tutoriais das playlists de Técnicos, Gestores e Médicos. Novos tópicos em breve.',
              topicos: ['Permissões', 'Vídeos de Técnico', 'Vídeos de Gestor', 'Vídeos de Médico'], pronto: false },
            { rota: 'padronizacao', icone: '📐', titulo: 'Padronização',
              descricao: 'Procedimentos operacionais padronizados: cadastro de usuários, cabeçalho e rodapé e alteração de senha.',
              topicos: ['Cadastro de usuários', 'Cabeçalho e rodapé', 'Alteração de senha', 'Checklist'], pronto: true },
            { rota: 'instalacao', icone: '🛠️', titulo: 'Instalação',
              descricao: 'Tutoriais passo a passo de instalação: MobileRouter, SQL Server e Worklist (instalação e configuração), com comandos prontos para copiar.',
              topicos: ['MobileRouter', 'SQL Server', 'Worklist', 'Configuração'], pronto: false },
            { rota: 'glossario', icone: '📖', titulo: 'Glossário',
              descricao: 'Termos do dia a dia do suporte explicados de forma simples: DICOM, PACS, Worklist, AE Title, DNS, ping e outros.',
              topicos: ['DICOM e PACS', 'Rede', 'Operação', 'Buscar termo'], pronto: true },
            { rota: 'downloads', icone: '📥', titulo: 'Downloads',
              descricao: 'Documentos e tutoriais em arquivo para baixar, como PDFs e arquivos do Word.',
              topicos: ['Guias', 'Tutoriais'], pronto: true }
        ]}
    ],

    // Colunas do Início (na ordem do menu)
    colunas: [
        { titulo: 'Painéis', icone: 'paineis', rotas: ['atendimento', 'implantacao', 'contratos'] },
        { titulo: 'Ferramentas', icone: 'ferramentas', rotas: ['senhas', 'assinatura', 'diagnostico', 'gerar-dicom', 'validador-xml', 'logo-unidade', 'downloads'] },
        { titulo: 'Guias', icone: 'guias', rotas: ['guia', 'portal', 'padronizacao', 'suporte', 'instalacao', 'glossario'] }
    ],
    nomes: { atendimento: 'Atendimento', implantacao: 'Implantação', contratos: 'Contratos', senhas: 'Gerador de senhas', assinatura: 'Gerador de assinatura',
             diagnostico: 'Diagnóstico de rede', 'gerar-dicom': 'Gerar DICOM de teste', 'validador-xml': 'Validador de XML', 'logo-unidade': 'Logo da unidade', downloads: 'Downloads', guia: 'Guia rápido', portal: 'Portal (tutorial)', padronizacao: 'Padronização',
             suporte: 'Sup 1 e Sup 2', instalacao: 'Instalação', glossario: 'Glossário' },
    atalhos: [['Gerar senha', '#/senhas'], ['Exames não sobem', '#/guia/exames-nao-sobem'], ['Diagnóstico de rede', '#/diagnostico'], ['Glossário', '#/glossario']],
    icones: {
        paineis: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
        ferramentas: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
        guias: '<path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z"/>',
        busca: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'
    },
    svg: function (k, n) { return '<svg width="' + (n || 16) + '" height="' + (n || 16) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">' + this.icones[k] + '</svg>'; },

    render: function (el) {
        var self = this, esc = Docs.esc.bind(Docs);
        var pronto = {};
        this.grupos.forEach(function (g) { g.itens.forEach(function (i) { pronto[i.rota] = i.pronto; }); });
        var hoje = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
        hoje = hoje.charAt(0).toUpperCase() + hoje.slice(1);
        var h = new Date().getHours(), saud = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';

        var html = '<div class="in">' +
            '<div class="in-ola"><small>' + esc(hoje) + '</small><h1 id="inOla">' + saud + '!</h1></div>' +
            '<div class="in-corpo"><div class="in-principal">' +
            '<label class="in-busca">' + this.svg('busca', 20) + '<input type="search" id="inBusca" placeholder="Busque uma ferramenta, guia, termo ou procedimento…" aria-label="Buscar em tudo" autocomplete="off"></label>' +
            '<div class="in-chips">' + this.atalhos.map(function (a) { return '<a href="' + a[1] + '">' + esc(a[0]) + '</a>'; }).join('') + '</div>' +
            '<div class="in-colunas">' + this.colunas.map(function (c) {
                return '<section class="in-sec"><h2>' + self.svg(c.icone) + esc(c.titulo) + '</h2>' + c.rotas.map(function (r) {
                    return '<a href="#/' + r + '">' + esc(self.nomes[r]) + (pronto[r] === false ? '<span class="in-obra">em construção</span>' : '') + '</a>';
                }).join('') + '</section>';
            }).join('') + '</div>' +
            '</div>' +
            '<aside class="in-pend" aria-live="polite"><div class="in-pend-topo"><h2>Pendências</h2><span>tempo real</span></div><div id="inPend"><p class="in-pend-vazio">Carregando…</p></div></aside>' +
            '</div></div>';
        el.innerHTML = html;

        // Busca grande: leva para a página de busca
        var cx = el.querySelector('#inBusca'), t;
        var ir = function () { var q = cx.value.trim(); if (q) location.hash = '#/busca/' + encodeURIComponent(q); };
        cx.addEventListener('keydown', function (e) { if (e.key === 'Enter') { clearTimeout(t); ir(); } });
        cx.addEventListener('input', function () { clearTimeout(t); t = setTimeout(ir, 700); });

        this.pendencias(el);
    },

    // ---------- Pendências (cada pessoa vê o que é da área dela) ----------
    pendencias: async function (el) {
        var box = el.querySelector('#inPend'), esc = Docs.esc.bind(Docs), self = this;
        if (!box) return;
        var entrar = function (msg, botao) {
            box.innerHTML = '<p class="in-pend-entrar">' + msg + '</p>' + (botao ? '<a class="btn" href="#/atendimento">Entrar</a>' : '');
        };
        if (typeof Auth === 'undefined' || !Auth.configurado()) { entrar('As pendências aparecem quando o site está ligado ao banco de dados.'); return; }
        var st; try { st = await Auth.estado(); } catch (e) { st = 'erro'; }
        if (st !== 'ok') { entrar('Entre com o seu usuário para ver as implantações, chamados e contratos que precisam de você.', true); return; }
        var p = Auth.perfil() || {}, db = Auth.cliente();
        var ola = document.getElementById('inOla');
        if (ola && p.nome) ola.textContent = ola.textContent.replace('!', ', ' + String(p.nome).split(' ')[0]);

        var blocos = [], tarefas = [];
        var item = function (tit, sub, botao) { return '<div class="in-pend-item"><span><strong>' + esc(tit) + '</strong><small>' + esc(sub || '') + '</small></span>' + botao + '</div>'; };
        var bloco = function (ordem, titulo, itens, vazio, mais) {
            blocos.push({ ordem: ordem, html: '<div class="in-pend-tit">' + titulo + '</div>' + (itens.length ? itens.join('') : '<p class="in-pend-vazio">' + vazio + '</p>') + (mais || '') });
        };
        var quando = function (d) { try { return new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };

        var implanta = typeof ImplantacaoPagina !== 'undefined' && ImplantacaoPagina.temAcesso(p);
        if (implanta) {
            tarefas.push(db.from('implantacoes').select('id, cliente, criado_em').eq('status', 'planejada').is('responsavel_id', null).order('criado_em').limit(4).then(function (r) {
                if (r.error) return;
                bloco(1, 'Implantações novas', (r.data || []).map(function (i) {
                    return item(i.cliente, 'sem responsável · ' + quando(i.criado_em), '<button type="button" data-pegar="' + i.id + '">Pegar</button>');
                }), 'Nenhuma implantação nova.', '');
            }));
            tarefas.push(db.from('implantacoes').select('id, cliente').eq('responsavel_id', p.id).in('status', ['andamento', 'pausada']).limit(8).then(async function (r) {
                if (r.error) return;
                var paradas = [];
                await Promise.all((r.data || []).map(async function (i) {
                    try { var q = await db.rpc('pendencia_implantacao', { p_impl: i.id }); if (q.data && q.data.texto) paradas.push(item(i.cliente, q.data.texto, '<a class="btn sec" href="#/implantacao">Abrir</a>')); } catch (e) {}
                }));
                bloco(4, 'Minhas implantações paradas', paradas.slice(0, 4), 'Nenhuma parada. 👍', '');
            }));
        }
        if ((p.setores || []).length) {
            tarefas.push(db.from('chamados').select('id, cliente_nome, cliente_local, ultima_msg, criado_em').eq('status', 'fila').order('criado_em').limit(4).then(function (r) {
                if (r.error) return;
                bloco(2, 'Chamados na fila', (r.data || []).map(function (c) {
                    return item(c.cliente_nome + (c.cliente_local ? ' · ' + c.cliente_local : ''), (c.ultima_msg || 'Novo chamado') + ' · ' + quando(c.criado_em), '<a class="btn" href="#/atendimento">Atender</a>');
                }), 'Fila vazia.', '');
            }));
        }
        if (['admin', 'gestor_comercial'].indexOf(p.papel) >= 0) {
            tarefas.push(db.from('contratos_lista').select('id, numero, cliente_nome').eq('status', 'aguardando').order('id').limit(4).then(function (r) {
                if (r.error) return;
                bloco(3, 'Contratos aguardando aprovação', (r.data || []).map(function (c) {
                    return item(c.cliente_nome, (c.numero || 'Contrato') + ' · enviado pelo comercial', '<a class="btn" href="#/contratos">Ver</a>');
                }), 'Nada aguardando aprovação.', '');
            }));
        } else if (['comercial', 'financeiro'].indexOf(p.papel) >= 0) {
            tarefas.push(db.from('contratos_lista').select('id, numero, cliente_nome, status').in('status', ['rascunho', 'enviada']).order('id', { ascending: false }).limit(4).then(function (r) {
                if (r.error) return;
                bloco(3, 'Propostas em aberto', (r.data || []).map(function (c) {
                    return item(c.cliente_nome, (c.numero || 'Proposta') + ' · ' + (c.status === 'enviada' ? 'com o cliente' : 'em elaboração'), '<a class="btn sec" href="#/contratos">Ver</a>');
                }), 'Nenhuma proposta em aberto.', '');
            }));
        }
        await Promise.all(tarefas.map(function (t) { return Promise.resolve(t).catch(function () {}); }));
        if (!document.body.contains(box)) return;
        blocos.sort(function (a, b) { return a.ordem - b.ordem; });
        box.innerHTML = blocos.length ? blocos.map(function (b) { return b.html; }).join('') : '<p class="in-pend-vazio">Nada pendente para você agora.</p>';

        box.querySelectorAll('[data-pegar]').forEach(function (b) {
            b.addEventListener('click', async function () {
                b.disabled = true;
                try {
                    var r = await db.rpc('assumir_implantacao', { p_id: Number(b.dataset.pegar) });
                    if (r.error) throw r.error;
                    if (typeof ImplantacaoAviso !== 'undefined') ImplantacaoAviso.contar();
                    self.pendencias(el);
                } catch (e) { b.disabled = false; alert(e.message || 'Não foi possível pegar a implantação.'); }
            });
        });

        // Atualiza sozinho quando chega implantação nova
        if (!this._ouvindo) {
            this._ouvindo = true;
            document.addEventListener('implantacoes-novas', function () {
                var a = document.getElementById('app');
                if (document.body.dataset.rota === 'home' && a && a.querySelector('#inPend')) { clearTimeout(self._t); self._t = setTimeout(function () { self.pendencias(a); }, 400); }
            });
        }
    }
};