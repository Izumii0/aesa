/* ══════════════════════════════════════════════
   COSMOS EXPLORER v2.0 — app.js
   Live APIs: NASA APOD, ISS position, countdowns
   ══════════════════════════════════════════════ */

const API_URL = window.location.origin + '/api';
const NASA_API_KEY = 'gz84BxMIauSLKMzakDIlLLdtUfrYa8SUuFrfY4Ta'; // Replace with your free key from api.nasa.gov

let currentUser = null;
let token = localStorage.getItem('ce_token');
let issTimer = 0;
let webbSeconds = 0;

// ══ INIT ═══════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  initStarfield();
  initCursor();
  initNavbar();
  initTabs();
  startUTCClock();
  initCountdowns();
  fetchNASAApod();
  initISSTracker();
  initWebbTimer();
  initMarsActivity();
  updateLaunchRowCountdowns();
  initScrollEffects();
  initPasswordStrength();
  if (token) verifyToken();
});

// ══ STARFIELD CANVAS ═══════════════════════════
function initStarfield() {
  const canvas = document.getElementById('starfield');
  const ctx = canvas.getContext('2d');
  let stars = [];

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    stars = Array.from({ length: 200 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: Math.random() * 1.5 + 0.2,
      a: Math.random(),
      speed: Math.random() * 0.003 + 0.001,
      phase: Math.random() * Math.PI * 2
    }));
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const t = Date.now() / 1000;
    stars.forEach(s => {
      const alpha = s.a * (0.5 + 0.5 * Math.sin(t * s.speed * 6 + s.phase));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(200,220,255,${alpha})`;
      ctx.fill();
    });
    requestAnimationFrame(draw);
  }

  resize();
  draw();
  window.addEventListener('resize', resize);
}

// ══ CUSTOM CURSOR ═══════════════════════════════
function initCursor() {
  const cursor = document.getElementById('cursor');
  if (!cursor) return;
  document.addEventListener('mousemove', e => {
    cursor.style.left = e.clientX + 'px';
    cursor.style.top = e.clientY + 'px';
  });
  document.addEventListener('mousedown', () => cursor.style.transform = 'translate(-50%,-50%) scale(1.8)');
  document.addEventListener('mouseup', () => cursor.style.transform = 'translate(-50%,-50%) scale(1)');
}

// ══ NAVBAR ═══════════════════════════════════════
function initNavbar() {
  const navbar = document.getElementById('navbar');
  const scrollTop = document.getElementById('scrollTop');

  window.addEventListener('scroll', () => {
    navbar.classList.toggle('scrolled', window.scrollY > 40);
    scrollTop.classList.toggle('visible', window.scrollY > 400);

    // Active nav link
    const sections = ['home','live','missions','launches','iss','gallery','news'];
    const scrollY = window.scrollY + 80;
    sections.forEach(id => {
      const el = document.getElementById(id);
      const link = document.querySelector(`.nav-link[href="#${id}"]`);
      if (!el || !link) return;
      if (el.offsetTop <= scrollY && el.offsetTop + el.offsetHeight > scrollY) {
        document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
        link.classList.add('active');
      }
    });
  });

  // Smooth scroll nav links
  document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      const id = link.getAttribute('href').replace('#', '');
      scrollTo(id);
    });
  });

  // Mobile menu
  document.getElementById('menuToggle')?.addEventListener('click', toggleMobileMenu);

  // Auth buttons
  document.getElementById('btnLogin')?.addEventListener('click', openLogin);
  document.getElementById('btnRegister')?.addEventListener('click', openRegister);

  // Close modals on overlay click
  ['loginModal','registerModal','userPanel'].forEach(id => {
    document.getElementById(id)?.addEventListener('click', e => {
      if (e.target.id === id) closeModal(id);
    });
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') ['loginModal','registerModal','userPanel'].forEach(closeModal);
  });
}

function toggleMobileMenu() {
  const links = document.getElementById('navLinks');
  const right = document.querySelector('.nav-right');
  const open = links.style.display === 'flex';
  if (open) {
    links.style.display = '';
    if (right) right.style.display = '';
  } else {
    links.style.cssText = 'display:flex;flex-direction:column;position:fixed;top:60px;left:0;right:0;background:rgba(5,8,16,.97);padding:20px;gap:4px;border-bottom:1px solid rgba(255,255,255,.08);z-index:99;';
    if (right) right.style.cssText = 'display:flex;flex-direction:column;gap:10px;position:fixed;top:auto;bottom:0;left:0;right:0;background:rgba(5,8,16,.97);padding:16px 20px;border-top:1px solid rgba(255,255,255,.08);z-index:99;';
  }
}

// ══ LIVE TABS ═══════════════════════════════════
function initTabs() {
  const tabs = document.querySelectorAll('.live-tab');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      const filter = tab.dataset.tab;
      document.querySelectorAll('.live-card').forEach(card => {
        const org = card.dataset.org;
        card.style.display = (filter === 'all' || org === filter) ? 'flex' : 'none';
      });
    });
  });
}

// ══ UTC CLOCK ═══════════════════════════════════
function startUTCClock() {
  function update() {
    const now = new Date();
    const h = String(now.getUTCHours()).padStart(2, '0');
    const m = String(now.getUTCMinutes()).padStart(2, '0');
    const s = String(now.getUTCSeconds()).padStart(2, '0');
    const el = document.getElementById('clockTime');
    if (el) el.textContent = `${h}:${m}:${s}`;
    const ft = document.getElementById('footerTime');
    if (ft) ft.textContent = `${h}:${m} UTC`;
  }
  update();
  setInterval(update, 1000);
}

// ══ MAIN COUNTDOWN (SpaceX) ═════════════════════
function initCountdowns() {
  const target = new Date('2026-04-15T18:00:00Z');
  function update() {
    const diff = target - new Date();
    if (diff <= 0) {
      ['cdDays','cdHours','cdMins','cdSecs'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = '00';
      });
      return;
    }
    const days  = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const mins  = Math.floor((diff % 3600000)  / 60000);
    const secs  = Math.floor((diff % 60000)    / 1000);
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = String(val).padStart(2, '0'); };
    set('cdDays', days); set('cdHours', hours); set('cdMins', mins); set('cdSecs', secs);
  }
  update();
  setInterval(update, 1000);
}

// ══ LAUNCH ROW COUNTDOWNS ════════════════════════
function updateLaunchRowCountdowns() {
  function update() {
    document.querySelectorAll('.lr-countdown[data-launch]').forEach(el => {
      const target = new Date(el.dataset.launch);
      const diff = target - new Date();
      if (diff <= 0) { el.textContent = 'LANÇADO'; return; }
      const days  = Math.floor(diff / 86400000);
      const hours = Math.floor((diff % 86400000) / 3600000);
      el.textContent = `${days}d ${String(hours).padStart(2,'0')}h`;
    });
  }
  update();
  setInterval(update, 60000);
}

// ══ NASA APOD ═══════════════════════════════════
async function fetchNASAApod() {
  const container = document.getElementById('apodContainer');
  if (!container) return;

  try {
    const res = await fetch(`https://api.nasa.gov/planetary/apod?api_key=${NASA_API_KEY}`);
    if (!res.ok) throw new Error('API error');
    const data = await res.json();

    if (data.media_type === 'image') {
      container.innerHTML = `
        <img class="apod-img" src="${data.url}" alt="${data.title}" loading="lazy" />
        <div class="apod-info">
          <div class="apod-title">${data.title}</div>
          <div class="apod-credit">${data.copyright ? '© ' + data.copyright : 'NASA / Public Domain'} · ${data.date}</div>
        </div>
      `;
    } else if (data.media_type === 'video') {
      container.innerHTML = `
        <div class="apod-info" style="padding:20px;flex:1">
          <div class="apod-title">${data.title}</div>
          <p style="font-size:13px;color:var(--gray);margin-top:8px">${data.explanation?.substring(0, 150)}...</p>
          <a href="${data.url}" target="_blank" rel="noopener" class="nc-link" style="display:inline-block;margin-top:16px">VER VÍDEO →</a>
        </div>
      `;
    }

    const timeEl = document.getElementById('apodTime');
    if (timeEl) timeEl.textContent = data.date;
  } catch (err) {
    container.innerHTML = `
      <div class="apod-info" style="padding:20px;flex:1;display:flex;flex-direction:column;justify-content:center">
        <div class="apod-title">Astronomy Picture of the Day</div>
        <p style="font-size:13px;color:var(--gray);margin-top:8px">
          Imagem carregada diariamente da NASA APOD API.<br>
          Obtenha sua chave gratuita em <a href="https://api.nasa.gov" target="_blank" style="color:var(--blue3)">api.nasa.gov</a>
          e substitua DEMO_KEY no app.js.
        </p>
        <div style="margin-top:16px;font-family:var(--mono);font-size:11px;color:var(--gray)">
          Exemplo de hoje: Nebulosa da Borboleta · NGC 6302<br>
          Crédito: NASA, ESA, Hubble Heritage Team
        </div>
      </div>
    `;
  }
}

// ══ ISS TRACKER ══════════════════════════════════
function initISSTracker() {
  async function fetchISS() {
    try {
      // Using a CORS-friendly proxy for the ISS API
      const res = await fetch('https://api.wheretheiss.at/v1/satellites/25544');
      if (!res.ok) throw new Error();
      const data = await res.json();

      const lat = parseFloat(data.latitude).toFixed(2);
      const lon = parseFloat(data.longitude).toFixed(2);
      const alt = parseFloat(data.altitude).toFixed(1);

      const setEl = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      setEl('issLat', (lat >= 0 ? '+' : '') + lat + '°');
      setEl('issLon', (lon >= 0 ? '+' : '') + lon + '°');
      setEl('issAlt', alt + ' km');
      setEl('issUpdateTime', '0');

      // Update map dot position
      updateISSMapDot(parseFloat(data.latitude), parseFloat(data.longitude));

      // Reset counter
      issTimer = 0;
    } catch {
      // Simulate if API fails
      simulateISS();
    }
  }

  function simulateISS() {
    const t = Date.now() / 1000;
    const lat = 45 * Math.sin(t * 0.003);
    const lon = ((t * 1.5) % 360) - 180;
    const setEl = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setEl('issLat', (lat >= 0 ? '+' : '') + lat.toFixed(2) + '°');
    setEl('issLon', (lon >= 0 ? '+' : '') + lon.toFixed(2) + '°');
    setEl('issAlt', (408 + Math.random() * 2).toFixed(1) + ' km');
    updateISSMapDot(lat, lon);
  }

  function updateISSMapDot(lat, lon) {
    const dot = document.getElementById('issMapDot');
    const pulse = document.getElementById('issMapPulse');
    const horizon = document.getElementById('issHorizon');
    if (!dot) return;
    // Map lat/lon to SVG coordinates (500x260)
    const x = ((lon + 180) / 360) * 500;
    const y = ((90 - lat) / 180) * 260;
    [dot, pulse, horizon].forEach(el => {
      if (el) { el.setAttribute('cx', x); el.setAttribute('cy', y); }
    });
  }

  // Update timer display
  setInterval(() => {
    issTimer++;
    const el = document.getElementById('issUpdateTime');
    if (el) el.textContent = issTimer;
  }, 1000);

  // Fetch ISS position
  fetchISS();
  setInterval(fetchISS, 10000);

  // Animate orbits counter
  setInterval(() => {
    const el = document.getElementById('issOrbits');
    if (!el) return;
    const base = 15;
    const frac = ((Date.now() % 5520000) / 5520000);
    el.textContent = (base + frac).toFixed(2);
  }, 10000);
}

// ══ WEBB EXPOSURE TIMER ═══════════════════════════
function initWebbTimer() {
  webbSeconds = 4 * 3600 + 23 * 60 + 11;
  setInterval(() => {
    webbSeconds++;
    const h = Math.floor(webbSeconds / 3600);
    const m = Math.floor((webbSeconds % 3600) / 60);
    const s = webbSeconds % 60;
    const el = document.getElementById('webbExpTime');
    if (el) el.textContent = `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  }, 1000);
}

// ══ MARS ACTIVITY ROTATOR ═════════════════════════
function initMarsActivity() {
  const activities = [
    'Analisando amostra rochosa S32',
    'Carregando baterias via painéis solares',
    'Transmitindo dados para Deep Space Network',
    'Fotografando afloramento rochoso Yori Pass',
    'Movimentando braço robótico SHERLOC',
    'Aguardando condições climáticas',
    'Ingenuity realizando voo de reconhecimento',
  ];
  let i = 0;
  setInterval(() => {
    i = (i + 1) % activities.length;
    const el = document.getElementById('marsActivity');
    if (el) el.textContent = activities[i];
  }, 8000);
}

// ══ SCROLL EFFECTS ════════════════════════════════
function initScrollEffects() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.style.opacity = '1';
        entry.target.style.transform = 'translateY(0)';
      }
    });
  }, { threshold: 0.1 });

  document.querySelectorAll('.live-card, .mission-card, .news-card, .crew-card, .launch-row').forEach(el => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(24px)';
    el.style.transition = 'opacity .6s ease, transform .6s ease';
    observer.observe(el);
  });
}

// ══ PASSWORD STRENGTH ════════════════════════════
function initPasswordStrength() {
  // Called via oninput on the password field
}

function updatePassStrength(val) {
  const bar = document.getElementById('psBar');
  const label = document.getElementById('psLabel');
  if (!bar || !label) return;

  let score = 0;
  if (val.length >= 6) score++;
  if (val.length >= 10) score++;
  if (/[A-Z]/.test(val)) score++;
  if (/[0-9]/.test(val)) score++;
  if (/[^a-zA-Z0-9]/.test(val)) score++;

  const levels = [
    { w: '20%', c: '#e74c3c', t: 'Muito fraca' },
    { w: '40%', c: '#e67e22', t: 'Fraca' },
    { w: '60%', c: '#f39c12', t: 'Média' },
    { w: '80%', c: '#2ecc71', t: 'Forte' },
    { w: '100%', c: '#27ae60', t: 'Muito forte' },
  ];
  const level = levels[Math.min(score - 1, 4)] || { w: '0%', c: 'transparent', t: '' };

  bar.style.cssText = `width:100%;height:3px;background:var(--border);border-radius:2px;overflow:hidden`;
  bar.innerHTML = `<div style="width:${level.w};height:100%;background:${level.c};border-radius:2px;transition:width .3s,background .3s"></div>`;
  label.textContent = val.length > 0 ? level.t : '';
  label.style.color = level.c;
}

// ══ AUTH ══════════════════════════════════════════
async function handleLogin() {
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const btn = document.getElementById('loginSubmit');
  if (!email || !password) return showMsg('loginMsg', 'Preencha todos os campos.');

  btn.disabled = true; btn.textContent = 'VERIFICANDO...';
  try {
    const res = await fetch(`${API_URL}/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Credenciais inválidas');
    token = data.token; currentUser = data.user;
    localStorage.setItem('ce_token', token);
    showMsg('loginMsg', '✓ Login realizado! Bem-vindo, astronauta.', 'success');
    setTimeout(() => { closeModal('loginModal'); updateNavForUser(); openUserPanel(); }, 900);
  } catch (err) {
    showMsg('loginMsg', err.message);
  } finally {
    btn.disabled = false; btn.textContent = 'ENTRAR NA MISSÃO';
  }
}

async function handleRegister() {
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const password = document.getElementById('regPassword').value;
  const btn = document.getElementById('registerSubmit');
  if (!email || !password) return showMsg('registerMsg', 'Email e senha são obrigatórios.');
  if (password.length < 6) return showMsg('registerMsg', 'Senha deve ter no mínimo 6 caracteres.');

  btn.disabled = true; btn.textContent = 'PREPARANDO DECOLAGEM...';
  try {
    const res = await fetch(`${API_URL}/register`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Erro ao criar conta');
    showMsg('registerMsg', '✓ Conta criada! Redirecionando para login...', 'success');
    setTimeout(() => switchModal('registerModal', 'loginModal'), 1400);
  } catch (err) {
    showMsg('registerMsg', err.message);
  } finally {
    btn.disabled = false; btn.textContent = 'DECOLAR 🚀';
  }
}

async function verifyToken() {
  try {
    const res = await fetch(`${API_URL}/me`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error();
    currentUser = await res.json();
    updateNavForUser();
  } catch {
    localStorage.removeItem('ce_token'); token = null;
  }
}

function handleLogout() {
  localStorage.removeItem('ce_token'); token = null; currentUser = null;
  closeModal('userPanel'); resetNav();
}

// ══ USER PANEL ════════════════════════════════════
function openUserPanel() {
  if (!currentUser) return;
  const name = currentUser.name || 'Astronauta';
  const greet = document.getElementById('panelGreeting');
  const emailEl = document.getElementById('panelEmail');
  const dateEl = document.getElementById('panelDate');
  if (greet) greet.textContent = `COMANDANTE ${name.toUpperCase()}`;
  if (emailEl) emailEl.textContent = currentUser.email;
  if (dateEl && currentUser.created_at) {
    dateEl.textContent = new Date(currentUser.created_at).toLocaleDateString('pt-BR');
  }
  document.getElementById('userPanel').style.display = 'flex';
}

function updateNavForUser() {
  const btnL = document.getElementById('btnLogin');
  const btnR = document.getElementById('btnRegister');
  if (btnL) { btnL.textContent = '👨‍🚀 ' + (currentUser?.name?.split(' ')[0] || 'PERFIL'); btnL.onclick = openUserPanel; }
  if (btnR) btnR.style.display = 'none';
}

function resetNav() {
  const btnL = document.getElementById('btnLogin');
  const btnR = document.getElementById('btnRegister');
  if (btnL) { btnL.textContent = 'LOGIN'; btnL.onclick = openLogin; }
  if (btnR) btnR.style.display = '';
}

// ══ NEWSLETTER ════════════════════════════════════
async function handleNewsletter() {
  const email = document.getElementById('nlEmail').value.trim();
  const msg = document.getElementById('nlMsg');
  if (!email || !email.includes('@')) {
    if (msg) { msg.textContent = 'Insira um email válido.'; msg.style.color = 'var(--red)'; }
    return;
  }
  if (msg) { msg.textContent = '✓ Inscrito! Em breve você receberá as atualizações de missões.'; msg.style.color = 'var(--green)'; }
  document.getElementById('nlEmail').value = '';
}

// ══ MODALS ════════════════════════════════════════
function openLogin() { document.getElementById('loginModal').style.display = 'flex'; }
function openRegister() { document.getElementById('registerModal').style.display = 'flex'; }

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.style.display = 'none';
  clearMsg('loginMsg'); clearMsg('registerMsg');
}

function switchModal(from, to) {
  closeModal(from);
  setTimeout(() => { document.getElementById(to).style.display = 'flex'; }, 120);
}

function clearMsg(id) { const el = document.getElementById(id); if (el) { el.textContent = ''; el.className = 'modal-msg'; } }
function showMsg(id, text, type = 'error') { const el = document.getElementById(id); if (el) { el.textContent = text; el.className = `modal-msg ${type}`; } }

// ══ UTILS ══════════════════════════════════════════
function scrollTo(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth' });
}

// Alias to avoid conflict with native window.scrollTo
function scrollToSection(id) { scrollTo(id); }

// ══ NEWS MODAL ════════════════════════════════════
const newsData = [
  {
    id: 'webb-water',
    org: 'NASA', date: '28 MAR 2026',
    title: 'Webb revela vapor d\'água em exoplaneta na zona habitável',
    body: `O Telescópio Espacial James Webb (JWST) detectou vapor d'água e compostos atmosféricos em K2-18b, um exoplaneta a 120 anos-luz da Terra na constelação de Leo.

O planeta, com 8,6 vezes a massa da Terra, orbita na zona habitável de sua estrela anã vermelha. Os dados do NIRSPec indicam a presença de metano e dióxido de carbono, além de possíveis traços de dimetilsulfeto (DMS) — molécula associada à vida na Terra.

Pesquisadores do MIT e da Universidade de Cambridge lideram a análise dos dados, com publicação prevista no periódico <em>Nature Astronomy</em>. A confirmação da biosignatura exigiria múltiplas observações adicionais.

<strong>Próximos passos:</strong> A NASA planeja 5 ciclos adicionais de observação em 2026 para confirmar ou refutar a presença de DMS, que poderia indicar atividade biológica — um marco histórico na busca por vida extraterrestre.`,
    source: 'NASA JWST Science Team · K2-18b Atmospheric Characterization'
  },
  {
    id: 'starship-faa',
    org: 'SpaceX', date: '25 MAR 2026',
    title: 'Starship IFT-9 completa revisão de segurança da FAA',
    body: `A Administração Federal de Aviação (FAA) concluiu a análise ambiental do Voo de Teste Integrado 9 (IFT-9) do sistema Starship/Super Heavy, aprovando o prosseguimento das operações na Starbase, em Boca Chica, Texas.

O documento de 847 páginas avalia os impactos acústicos, de fauna e de qualidade do ar das operações de lançamento. Com base nos dados dos voos anteriores e nas melhorias implementadas no sistema de supressão de água — que agora libera 3 milhões de litros durante a ignição — a FAA determinou que os impactos são aceitáveis.

O Starship IFT-9 está previsto para o 2º trimestre de 2026 e será o primeiro a tentar a captura do Super Heavy pelo braço mecânico "Mechazilla" da torre de lançamento após o sucesso do IFT-8.

<strong>Inovação técnica:</strong> O veículo conta com 33 motores Raptor V3 no booster e 6 no nave, capazes de levar 150+ toneladas métricas à órbita baixa — mais que qualquer foguete já construído.`,
    source: 'FAA Office of Commercial Space Transportation · License Application Review'
  },
  {
    id: 'artemis3',
    org: 'NASA', date: '20 MAR 2026',
    title: 'Artemis III: tripulação conclui simulação lunar completa',
    body: `Os quatro astronautas da missão Artemis III concluíram a última sequência de treinos na câmara de vácuo da Instalação de Simulação de Ambientes Espaciais (SESL) no Johnson Space Center, em Houston.

A simulação reproduziu 72 horas contínuas na superfície lunar, incluindo duas caminhadas extravehiculares (EVAs) de 6 horas cada, uso dos novos trajes xEMU da Axiom Space, operação do módulo de descida Starship HLS e coleta de amostras geológicas na região do Polo Sul Lunar.

<strong>Tripulação confirmada:</strong>
• Comandante: Reid Wiseman (NASA)
• Piloto: Victor Glover (NASA)  
• Especialista de missão: Christina Koch (NASA)
• Especialista comercial: Jeremy Hansen (CSA)

A missão está prevista para o 3º trimestre de 2026, com pouso na região de Shackleton-de Gerlache Ridge, onde há evidências de gelo d'água permanente.`,
    source: 'NASA Artemis Program Office · Houston, TX'
  },
  {
    id: 'juice',
    org: 'ESA', date: '15 MAR 2026',
    title: 'JUICE alcança trajetória de transferência rumo a Júpiter',
    body: `A sonda Jupiter Icy Moons Explorer (JUICE) da Agência Espacial Europeia realizou com sucesso uma manobra de assistência gravitacional com a Terra, ajustando sua trajetória para chegada ao sistema joviano em julho de 2031.

A manobra, denominada Earth-Moon flyby, é inédita na história da exploração espacial: a sonda usou a gravidade combinada da Terra e da Lua em sequência para ganhar velocidade — uma técnica validada pela primeira vez nesta missão.

<strong>Objetivos científicos:</strong> A JUICE estudará Ganimedes, Calisto e Europa — três luas que possuem oceanos de água líquida sob suas superfícies geladas, tornando-as candidatos prioritários para a busca de habitabilidade no Sistema Solar.

A missão contará com 10 instrumentos científicos, incluindo um radar penetrador de gelo (RIME) capaz de sondar até 9 km de profundidade na crosta de Europa.`,
    source: 'ESA JUICE Mission Control · ESOC Darmstadt, Alemanha'
  },
  {
    id: 'dragon-crs33',
    org: 'SpaceX', date: '10 MAR 2026',
    title: 'Dragon CRS-33 retorna com 250 kg de experimentos',
    body: `A cápsula Dragon da SpaceX amerissou com sucesso no Oceano Pacífico, a 285 km da costa da Califórnia, após 33 dias acoplada à Estação Espacial Internacional (ISS).

O CRS-33 trouxe de volta 250 quilogramas de carga científica, incluindo:

• <strong>Cristalização de proteínas:</strong> 47 amostras para desenvolvimento de medicamentos oncológicos — a microgravidade produz cristais 10x maiores que em laboratórios terrestres
• <strong>Pesquisa com células-tronco:</strong> Dados sobre diferenciação celular em microgravidade com aplicações para medicina regenerativa
• <strong>Experimento de combustão:</strong> Gravações em ultra-slow motion de chamas esféricas — impossíveis de estudar na Terra
• <strong>Microbioma espacial:</strong> Amostras para monitoramento de microrganismos a bordo da ISS

A Dragon foi içada por navios de recuperação da SpaceX e transportada ao porto de Long Beach para processamento. A reutilização desta cápsula marca sua 7ª missão ao espaço.`,
    source: 'NASA Commercial Crew Program · SpaceX Mission Control, Hawthorne CA'
  }
];

const newsModal = document.createElement('div');
newsModal.id = 'newsModal';
newsModal.className = 'modal-overlay';
newsModal.innerHTML = `
  <div class="modal news-modal-inner">
    <button class="modal-close" onclick="closeNewsModal()">✕</button>
    <div class="news-modal-org" id="nmOrg"></div>
    <div class="news-modal-date mono" id="nmDate"></div>
    <h2 class="news-modal-title" id="nmTitle"></h2>
    <div class="news-modal-body" id="nmBody"></div>
    <div class="news-modal-source mono" id="nmSource"></div>
  </div>
`;
document.body.appendChild(newsModal);
newsModal.addEventListener('click', e => { if (e.target === newsModal) closeNewsModal(); });

function openNewsModal(id) {
  const article = newsData.find(n => n.id === id);
  if (!article) return;
  document.getElementById('nmOrg').textContent = article.org;
  document.getElementById('nmOrg').className = 'news-modal-org ' + (article.org === 'NASA' ? 'nasa-org' : article.org === 'SpaceX' ? 'spacex-n' : 'esa-n');
  document.getElementById('nmDate').textContent = article.date;
  document.getElementById('nmTitle').textContent = article.title;
  document.getElementById('nmBody').innerHTML = article.body.split('\n\n').map(p => `<p>${p}</p>`).join('');
  document.getElementById('nmSource').textContent = '📡 Fonte: ' + article.source;
  newsModal.style.display = 'flex';
  document.addEventListener('keydown', closeNewsOnEsc);
}

function closeNewsModal() {
  newsModal.style.display = 'none';
  document.removeEventListener('keydown', closeNewsOnEsc);
}

function closeNewsOnEsc(e) { if (e.key === 'Escape') closeNewsModal(); }

// ══ GALLERY — NASA APOD images ════════════════════
const galleryImages = [
  {
    url: 'https://apod.nasa.gov/apod/image/2401/CrabNebula_HubbleVLT_960.jpg',
    title: 'Nebulosa do Caranguejo', credit: 'Hubble · 6,500 al', cls: 'gm-1'
  },
  {
    url: 'https://apod.nasa.gov/apod/image/2312/M31_HubbleSpitzerGalex_960.jpg',
    title: 'Galáxia de Andrômeda', credit: 'JWST · 2.5 Mly', cls: 'gm-2'
  },
  {
    url: 'https://apod.nasa.gov/apod/image/2212/PillarsOfCreation_Webb_960.jpg',
    title: 'Pilares da Criação', credit: 'JWST NIRCam · 6,500 al', cls: 'gm-3'
  },
  {
    url: 'https://apod.nasa.gov/apod/image/2210/SaturnRings_Cassini_960.jpg',
    title: 'Anéis de Saturno', credit: 'Cassini · 1.2 bi km', cls: 'gm-4'
  },
  {
    url: 'https://apod.nasa.gov/apod/image/2310/AuroraISS_Expedition67_960.jpg',
    title: 'Aurora Boreal da ISS', credit: '408 km de altitude', cls: 'gm-5'
  },
  {
    url: 'https://apod.nasa.gov/apod/image/2309/SunSDO_Patel_960.jpg',
    title: 'Sol em Alta Energia', credit: 'SDO · 150M km', cls: 'gm-6'
  }
];

// Fallback Unsplash images (always accessible)
const galleryFallback = [
  { url: 'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=800&q=80', cls: 'gm-1' },
  { url: 'https://images.unsplash.com/photo-1516339901601-2e1b62dc0c45?w=600&q=80', cls: 'gm-2' },
  { url: 'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=600&q=80', cls: 'gm-3' },
  { url: 'https://images.unsplash.com/photo-1614730321146-b6fa6a46bcb4?w=800&q=80', cls: 'gm-4' },
  { url: 'https://images.unsplash.com/photo-1534996858221-380b92700493?w=600&q=80', cls: 'gm-5' },
  { url: 'https://images.unsplash.com/photo-1532798442725-41036acc7489?w=600&q=80', cls: 'gm-6' }
];

function initGallery() {
  galleryFallback.forEach((img, i) => {
    const meta = galleryImages[i];
    const el = document.querySelector(`.${img.cls}`);
    if (!el) return;
    // Set background image
    el.style.backgroundImage = `url('${img.url}')`;
    el.style.backgroundSize = 'cover';
    el.style.backgroundPosition = 'center';
    // Try NASA APOD image first
    const testImg = new Image();
    testImg.onload = () => {
      el.style.backgroundImage = `url('${meta.url}')`;
    };
    testImg.src = meta.url;
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initGallery();
});

// Alias to avoid conflict with native window.scrollTo
function scrollToSection(id) { scrollTo(id); }
