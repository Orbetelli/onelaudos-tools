const app = document.getElementById('app');

async function downloads(){
  app.innerHTML = '<h1>Downloads</h1><p class="pg-sub">Guias e tutoriais para baixar e enviar ao cliente.</p><div class="dl-barra"><input type="search" id="q" placeholder="Buscar documento..." aria-label="Buscar documento"><div class="pw-tabs dl-filtros" role="tablist" id="dlCats"></div></div><div id="res" class="dl-lista"></div>';
  const res = app.querySelector('#res'), cats = app.querySelector('#dlCats');
  let lista = [], cat = '', q = '';
  try { lista = await Docs.load('downloads/manifest.json'); } catch(e){ res.innerHTML = `<p class="vazio">${Docs.esc(e.message)}</p>`; return; }
  const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const categorias = [...new Set(lista.map(d => d.categoria).filter(Boolean))];
  const abas = () => { cats.innerHTML = ['', ...categorias].map(c => `<button type="button" class="pw-tab${c === cat ? ' active' : ''}" data-cat="${Docs.esc(c)}">${Docs.esc(c || 'Todos')}</button>`).join(''); };
  const mostrar = () => {
    const f = lista.filter(d => (!cat || d.categoria === cat) && (!q || norm(d.titulo + ' ' + d.categoria).includes(q)));
    res.innerHTML = f.length ? f.map(d => { const ext = d.arquivo.split('.').pop().toUpperCase(); return `<div class="dl-item"><span class="dl-tipo">${Docs.esc(ext)}</span><span class="dl-info"><strong>${Docs.esc(d.titulo)}</strong><small>${Docs.esc(d.categoria || '')}</small></span><a class="btn sec" href="downloads/${encodeURIComponent(d.arquivo)}" download>Baixar</a></div>`; }).join('') : '<p class="vazio">Nada encontrado.</p>';
  };
  abas(); mostrar();
  cats.addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (!b) return; cat = b.dataset.cat; abas(); mostrar(); });
  app.querySelector('#q').addEventListener('input', e => { q = norm(e.target.value.trim()); mostrar(); });
}

// Cada rota recebe "param": o que vem depois da rota no endereço (ex.: #/guia/internet-conexao abre essa seção)
const rotas = {
  home: () => Home.render(app),
  guia: p => Guia.render(app, p),
  senhas: () => Senha.render(app),
  assinatura: () => Assinatura.render(app),
  portal: p => Portal.render(app, p),
  padronizacao: p => Padronizacao.render(app, p),
  suporte: () => Suporte.render(app),
  instalacao: p => Instalacao.render(app, p),
  diagnostico: p => Diagnostico.render(app, p),
  glossario: p => Glossario.render(app, p),
  busca: p => Busca.render(app, p),
  atendimento: () => Atendimento.render(app),
  contratos: () => Contratos.render(app),
  implantacao: () => ImplantacaoPagina.render(app),
  'gerar-dicom': () => DicomGerador.render(app),
  'validador-xml': () => XmlValidador.render(app),
  'logo-unidade': () => LogoUnidade.render(app),
  downloads
};

// Em vez de deixar a página em branco, mostra o que deu errado
function mostrarErro(e){
  console.error(e);
  app.textContent = '';
  const h = document.createElement('h1'); h.textContent = 'Erro ao abrir a página';
  const p = document.createElement('p'); p.className = 'vazio'; p.textContent = (e && e.message) ? e.message : String(e);
  const t = document.createElement('p'); t.className = 'tag';
  t.textContent = 'Confira se os arquivos estão nas pastas certas (js/, content/, css/) e atualize com Ctrl+Shift+R. Detalhes no console (F12).';
  app.append(h, p, t);
}

function navegar(){
  const partes = location.hash.replace('#/','').split('/');
  const nome = partes[0] || 'home';
  let param = partes.slice(1).join('/');
  document.body.dataset.rota = rotas[nome] ? nome : 'home'; // o Atendimento usa a tela inteira
  try { param = decodeURIComponent(param); } catch (e) {}
  try { Promise.resolve((rotas[nome] || rotas.home)(param)).catch(mostrarErro); }
  catch (e) { mostrarErro(e); }
  if (window.MenuPastas) MenuPastas.marcar(rotas[nome] ? nome : 'home');
  // caixa de busca do menu: acompanha a busca aberta e limpa ao sair dela
  const cx = document.getElementById('buscaGlobal');
  if (cx && document.activeElement !== cx) cx.value = (nome === 'busca') ? param : '';
}
// ---- Menu: barra de ícones + pasta que abre ao lado ----
const MenuPastas = window.MenuPastas = {
  pasta: null,
  el: () => document.getElementById('menuPasta'),
  abrir(nome) {
    const p = this.el(); if (!p) return;
    this.pasta = nome;
    p.hidden = !nome;
    p.querySelectorAll('.menu-grupo').forEach(g => g.classList.toggle('aberto', g.dataset.grupo === nome));
    document.querySelectorAll('#menu .rail-item[data-rail]').forEach(b => { if (b.tagName === 'BUTTON') b.setAttribute('aria-expanded', String(b.dataset.rail === nome)); });
    if (nome) { const l = p.querySelector('.menu-grupo.aberto a'); if (l && document.activeElement && document.activeElement.closest('#menu')) l.focus(); }
  },
  fechar() { if (this.pasta) this.abrir(null); },
  iniciar() {
    document.querySelectorAll('#menu button.rail-item').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      this.abrir(this.pasta === b.dataset.rail ? null : b.dataset.rail);
    }));
    document.querySelectorAll('#menuPasta a').forEach(a => a.addEventListener('click', () => this.fechar()));
    document.addEventListener('click', e => { if (this.pasta && !e.target.closest('#menuPasta')) this.fechar(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && this.pasta) { const b = document.querySelector('#menu button[data-rail="' + this.pasta + '"]'); this.fechar(); if (b) b.focus(); } });
  },
  // Marca a página atual: o link dentro da pasta e o ícone da pasta na barra
  marcar(nome) {
    let grupo = nome === 'home' ? 'home' : null, titulo = '';
    document.querySelectorAll('#menuPasta a').forEach(a => {
      const on = a.getAttribute('href') === '#/' + nome;
      a.classList.toggle('active', on);
      if (on) { grupo = a.closest('.menu-grupo').dataset.grupo; titulo = a.firstChild.textContent.trim(); }
    });
    document.querySelectorAll('#menu .rail-item').forEach(b => b.classList.toggle('ativo', b.dataset.rail === grupo));
    const c = document.getElementById('topoCaminho');
    if (c) {
      const nomes = { paineis: 'Painéis', ferramentas: 'Ferramentas', guias: 'Guias' };
      c.textContent = '';
      if (nome === 'busca') { c.innerHTML = '<strong>Busca</strong>'; }
      else if (grupo === 'home' || !grupo) { c.innerHTML = '<strong>Onelaudos</strong> Tools'; }
      else { c.append(nomes[grupo] + ' › '); const s = document.createElement('strong'); s.textContent = titulo; c.append(s); }
    }
  }
};
MenuPastas.iniciar();
window.addEventListener('hashchange', () => MenuPastas.fechar());

// ---- Tema claro / escuro (lembra a escolha de cada pessoa neste navegador) ----
const Tema = window.Tema = {
  atual: () => document.documentElement.dataset.tema || 'escuro',
  definir(t) {
    document.documentElement.dataset.tema = t;
    try { localStorage.setItem('tema', t); } catch (e) {}
    this.marcar();
  },
  marcar() { document.querySelectorAll('.tema-alterna button').forEach(b => { const on = b.dataset.tema === this.atual(); b.classList.toggle('ativo', on); b.setAttribute('aria-pressed', String(on)); }); },
  iniciar() {
    document.querySelectorAll('.tema-alterna button').forEach(b => b.addEventListener('click', () => this.definir(b.dataset.tema)));
    this.marcar();
  }
};
Tema.iniciar();

// ---- Bolinha com as iniciais de quem está logado (topo) ----
const TopoUsuario = window.TopoUsuario = {
  async atualizar() {
    const el = document.getElementById('topoUsuario'); if (!el) return;
    let p = null;
    try { if (typeof Auth !== 'undefined' && Auth.configurado() && (await Auth.estado()) === 'ok') p = Auth.perfil(); } catch (e) {}
    if (!p) { el.hidden = true; return; }
    const ini = String(p.nome || '?').trim().split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase();
    el.textContent = ini; el.title = p.nome + (p.email ? ' · ' + p.email : ''); el.hidden = false;
  }
};
if (typeof Auth !== 'undefined') { Auth.aoMudar(() => TopoUsuario.atualizar()); setTimeout(() => TopoUsuario.atualizar(), 0); }
window.addEventListener('hashchange', navegar);
window.addEventListener('hashchange', function () { if (window.ImplantacaoAviso) ImplantacaoAviso.iniciar(); });

// ---- Caixa de busca global (topo) ----
(function(){
  const cx = document.getElementById('buscaGlobal');
  if (!cx) return;
  let t;
  const ir = () => {
    const q = cx.value.trim();
    const alvo = q ? '#/busca/' + encodeURIComponent(q) : '#/busca';
    if (location.hash.indexOf('#/busca') === 0) location.replace(alvo); // já estava na busca: não enche o histórico
    else location.hash = alvo;
  };
  cx.addEventListener('input', () => { clearTimeout(t); t = setTimeout(ir, 250); });
  cx.addEventListener('keydown', e => {
    if (e.key === 'Enter') { clearTimeout(t); ir(); }
    if (e.key === 'Escape') { cx.value = ''; cx.blur(); }
  });
  // tecla "/" foca a busca (fora de campos de digitação)
  document.addEventListener('keydown', e => {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
    const el = document.activeElement, tag = el && el.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (el && el.isContentEditable)) return;
    e.preventDefault(); cx.focus(); cx.select();
  });
})();

navegar();