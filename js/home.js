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
              topicos: ['Remover fundo', 'Assinatura dupla', 'Arrastar para posicionar', 'Baixar PNG'], pronto: true }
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

    render: function (el) {
        var esc = Docs.esc.bind(Docs);
        var html = '<h1>Onelaudos <span class="home-acc">Tools</span></h1>' +
            '<p class="home-sub">Ferramentas e documentação para a equipe de suporte. Escolha uma seção abaixo ou use a busca no menu para procurar em tudo (atalho: tecle /).</p>';
        this.grupos.forEach(function (g) {
            html += '<h2 class="home-grupo">' + esc(g.titulo) + '</h2><div class="home-grid">';
            g.itens.forEach(function (i) {
                html += '<a class="home-card" href="#/' + esc(i.rota) + '">' +
                    '<div class="home-topo"><span class="home-ico">' + i.icone + '</span>' +
                    (i.pronto ? '' : '<span class="home-badge">Em construção</span>') + '</div>' +
                    '<strong>' + esc(i.titulo) + '</strong>' +
                    '<p>' + esc(i.descricao) + '</p>' +
                    '<div class="home-tags">' + i.topicos.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>' +
                    '</a>';
            });
            html += '</div>';
        });
        el.innerHTML = html;
    }
};