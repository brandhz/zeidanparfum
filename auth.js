// auth.js — Autenticação, cabeçalho da conta e sincronização com Supabase
const ZEIDAN_SUPABASE_URL = "https://pvqgpcltqcuaprkefsqf.supabase.co";
const ZEIDAN_SUPABASE_KEY = "sb_publishable_SXhc_XSQ12pqaihhlfzAmQ_hS7wF_vH";

window.zeidanSupabase = window.supabase.createClient(
  ZEIDAN_SUPABASE_URL,
  ZEIDAN_SUPABASE_KEY
);

window.zeidanUser = null;
window.zeidanPerfil = null;

(function injetarEstiloContaHeader() {
  if (document.getElementById("zeidan-auth-style")) return;
  const style = document.createElement("style");
  style.id = "zeidan-auth-style";
  style.textContent = `
    .z-account-box {
      display: flex;
      align-items: center;
      gap: 8px;
      color: #ffffff;
      text-decoration: none;
      margin-right: 4px;
    }
    .z-account-icon-link {
      color: #ffffff;
      font-size: 20px;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 6px;
      transition: opacity 0.2s;
    }
    .z-account-icon-link:hover { opacity: 0.8; }
    .z-account-text {
      display: flex;
      flex-direction: column;
      line-height: 1.2;
      text-align: left;
    }
    .z-account-greeting {
      color: #ffffff;
      font-size: 12.5px;
      font-weight: 700;
      white-space: nowrap;
      max-width: 150px;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .z-account-greeting:hover { text-decoration: underline; }
    .z-account-sub {
      background: none;
      border: none;
      padding: 0;
      margin: 0;
      color: rgba(255, 255, 255, 0.78);
      font-family: inherit;
      font-size: 11px;
      cursor: pointer;
      text-align: left;
      text-decoration: none;
    }
    .z-account-sub:hover { color: #ffffff; text-decoration: underline; }
    .z-mobile-fav-nav-btn {
      display: none !important;
    }
    @media (max-width: 900px) {
      .z-account-text { display: none; }
      .z-account-box { margin-right: 0; }
      #fav-btn { display: none !important; }
      .z-mobile-fav-nav-btn {
        display: flex !important;
        align-items: center;
        gap: 8px;
      }
    }
  `;
  document.head.appendChild(style);
})();

async function garantirPerfil(user) {
  if (!user) return null;
  const { data: perfil } = await window.zeidanSupabase
    .from("perfis")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (perfil) return perfil;

  const novoPerfil = {
    id: user.id,
    nome: user.user_metadata?.nome || user.email.split("@")[0],
    email: user.email,
    cpf: user.user_metadata?.cpf || "",
    telefone: user.user_metadata?.telefone || ""
  };

  const { data: criado } = await window.zeidanSupabase
    .from("perfis")
    .upsert(novoPerfil)
    .select()
    .single();

  return criado || novoPerfil;
}

function renderizarBotaoContaHeader(user, perfil) {
  const actions = document.querySelector(".z-header-actions");
  if (!actions) return;

  let box = document.getElementById("z-account-header-box");
  if (!box) {
    box = document.createElement("div");
    box.id = "z-account-header-box";
    box.className = "z-account-box";
    actions.insertBefore(box, actions.firstChild);
  }

  if (user) {
    const nomeCompleto = (perfil?.nome || user.user_metadata?.nome || user.email.split("@")[0]).trim();
    const primeiroNome = nomeCompleto.split(/\s+/)[0];

    box.innerHTML = `
      <a href="conta.html" class="z-account-icon-link" aria-label="Minha Conta" title="Minha Conta">
        <i class="fa-regular fa-user"></i>
      </a>
      <div class="z-account-text">
        <a href="conta.html" class="z-account-greeting">Olá, ${primeiroNome}!</a>
        <button type="button" class="z-account-sub" id="z-btn-header-logout">Sair</button>
      </div>
    `;

    const btnSair = document.getElementById("z-btn-header-logout");
    if (btnSair) {
      btnSair.onclick = () => window.zeidanLogout();
    }
  } else {
    box.innerHTML = `
      <a href="conta.html" class="z-account-icon-link" aria-label="Entrar na conta" title="Entrar ou Cadastrar">
        <i class="fa-regular fa-user"></i>
      </a>
      <div class="z-account-text">
        <a href="conta.html" class="z-account-greeting">Minha Conta</a>
        <a href="conta.html" class="z-account-sub">Entrar / Cadastrar</a>
      </div>
    `;
  }
}

window.zeidanLogout = async function () {
  await window.zeidanSupabase.auth.signOut();
  localStorage.removeItem("zeidanFavoritos");
  window.zeidanUser = null;
  window.zeidanPerfil = null;
  window.location.href = "conta.html";
};

window.zeidanGetAccessToken = async function () {
  const { data } = await window.zeidanSupabase.auth.getSession();
  return data?.session?.access_token || null;
};

// Helpers prontos para sincronizar favoritos com a conta
window.zeidanListarFavoritos = async function () {
  if (!window.zeidanUser) return [];
  const { data } = await window.zeidanSupabase
    .from("favoritos")
    .select("produto_nome")
    .eq("user_id", window.zeidanUser.id);
  return (data || []).map(item => item.produto_nome);
};

window.zeidanSalvarFavorito = async function (produtoNome) {
  if (!window.zeidanUser || !produtoNome) return;
  await window.zeidanSupabase
    .from("favoritos")
    .upsert(
      { user_id: window.zeidanUser.id, produto_nome: produtoNome },
      { onConflict: "user_id,produto_nome" }
    );
};

window.zeidanRemoverFavorito = async function (produtoNome) {
  if (!produtoNome) return;
  const locais = JSON.parse(localStorage.getItem("zeidanFavoritos")) || [];
  localStorage.setItem(
    "zeidanFavoritos",
    JSON.stringify(locais.filter(f => f !== produtoNome))
  );
  if (!window.zeidanUser) return;
  await window.zeidanSupabase
    .from("favoritos")
    .delete()
    .eq("user_id", window.zeidanUser.id)
    .eq("produto_nome", produtoNome);
};

async function iniciarAuthHeader() {
  const { data } = await window.zeidanSupabase.auth.getSession();
  const user = data?.session?.user || null;
  window.zeidanUser = user;
  window.zeidanPerfil = user ? await garantirPerfil(user) : null;
  renderizarBotaoContaHeader(window.zeidanUser, window.zeidanPerfil);
  window.dispatchEvent(new CustomEvent("zeidan:auth-ready", {
    detail: { user: window.zeidanUser, perfil: window.zeidanPerfil }
  }));
}

window.zeidanSupabase.auth.onAuthStateChange(async (_event, session) => {
  window.zeidanUser = session?.user || null;
  window.zeidanPerfil = window.zeidanUser ? await garantirPerfil(window.zeidanUser) : null;
  renderizarBotaoContaHeader(window.zeidanUser, window.zeidanPerfil);
});

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", iniciarAuthHeader);
} else {
  iniciarAuthHeader();
}
window.zeidanExigirLoginModal = function (mensagem) {
  if (!document.getElementById("zeidan-login-modal-style")) {
    const style = document.createElement("style");
    style.id = "zeidan-login-modal-style";
    style.textContent = `
      .z-auth-modal-overlay {
        position: fixed;
        inset: 0;
        background: rgba(4, 23, 57, 0.65);
        backdrop-filter: blur(3px);
        z-index: 100000;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        animation: zFadeIn 0.2s ease;
      }
      .z-auth-modal-card {
        background: #ffffff;
        color: #1f2937;
        width: 100%;
        max-width: 390px;
        border-radius: 16px;
        padding: 26px 24px 22px;
        text-align: center;
        box-shadow: 0 20px 50px rgba(4, 23, 57, 0.35);
        animation: zPopIn 0.22s ease;
        font-family: 'Inter', system-ui, sans-serif;
      }
      .z-auth-modal-icon {
        width: 52px;
        height: 52px;
        border-radius: 50%;
        background: rgba(4, 23, 57, 0.08);
        color: #041739;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 22px;
        margin: 0 auto 14px;
      }
      .z-auth-modal-card h3 {
        margin: 0 0 8px 0;
        font-size: 18px;
        font-weight: 800;
        color: #041739;
      }
      .z-auth-modal-card p {
        margin: 0 0 20px 0;
        font-size: 13.5px;
        line-height: 1.5;
        color: #4b5563;
      }
      .z-auth-modal-actions {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .z-auth-modal-btn-primary {
        width: 100%;
        height: 44px;
        border: none;
        border-radius: 10px;
        background: #041739;
        color: #ffffff;
        font-family: inherit;
        font-size: 14px;
        font-weight: 700;
        cursor: pointer;
      }
      .z-auth-modal-btn-primary:hover { background: #0d2b63; }
      .z-auth-modal-btn-secondary {
        width: 100%;
        height: 40px;
        border: 1px solid #d1d5db;
        border-radius: 10px;
        background: #ffffff;
        color: #374151;
        font-family: inherit;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
      }
      .z-auth-modal-btn-secondary:hover { background: #f9fafb; }
      @keyframes zFadeIn { from { opacity: 0; } to { opacity: 1; } }
      @keyframes zPopIn { from { transform: scale(0.94); opacity: 0; } to { transform: scale(1); opacity: 1; } }
    `;
    document.head.appendChild(style);
  }

  document.getElementById("z-auth-required-modal")?.remove();

  const overlay = document.createElement("div");
  overlay.id = "z-auth-required-modal";
  overlay.className = "z-auth-modal-overlay";
  overlay.innerHTML = `
    <div class="z-auth-modal-card" role="dialog" aria-modal="true">
      <div class="z-auth-modal-icon">
        <i class="fa-regular fa-user"></i>
      </div>
      <h3>Entre na sua conta</h3>
      <p>${mensagem || "Faça login ou crie sua conta para finalizar o pagamento e acompanhar seu pedido."}</p>
      <div class="z-auth-modal-actions">
        <button type="button" class="z-auth-modal-btn-primary" id="z-modal-ir-login">
          Entrar ou criar conta
        </button>
        <button type="button" class="z-auth-modal-btn-secondary" id="z-modal-fechar-login">
          Continuar olhando
        </button>
      </div>
    </div>
  `;

  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) overlay.remove();
  });

  document.body.appendChild(overlay);

  document.getElementById("z-modal-ir-login").onclick = () => {
    window.location.href = `conta.html?redirect=${encodeURIComponent(window.location.href)}`;
  };
  document.getElementById("z-modal-fechar-login").onclick = () => {
    overlay.remove();
  };
};

(function adicionarFavoritosNoMenuMobile() {
  function inserir() {
    if (!document.getElementById("fav-btn")) return;
    const navInner = document.querySelector(".z-nav-inner");
    if (!navInner || document.getElementById("z-mobile-fav-nav-btn")) return;

    const btn = document.createElement("button");
    btn.id = "z-mobile-fav-nav-btn";
    btn.type = "button";
    btn.className = "nav-button z-mobile-fav-nav-btn";
    btn.innerHTML = `<i class="fa-regular fa-heart"></i> Meus Favoritos`;
    btn.onclick = () => {
      if (typeof window.toggleMobileNav === "function") window.toggleMobileNav();
      if (typeof window.toggleFavoritosDrawer === "function") window.toggleFavoritosDrawer();
    };

    navInner.appendChild(btn);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", inserir);
  } else {
    inserir();
  }
})();

(function iniciarEfeitoFooterDinamico() {
  function montar() {
    const footer = document.querySelector("footer.site-footer") || document.querySelector("footer");
    if (!footer || footer.dataset.fxAtivo === "1") return;
    footer.dataset.fxAtivo = "1";

    if (!document.getElementById("zeidan-footer-fx-style")) {
      const style = document.createElement("style");
      style.id = "zeidan-footer-fx-style";
      style.textContent = `
        .z-footer-fx-host {
          position: relative !important;
          overflow: hidden !important;
          background-color: #041739 !important;
          isolation: isolate;
        }
        .z-footer-fx-host > :not(.z-footer-fx-canvas):not(.z-footer-fx-toggle) {
          position: relative;
          z-index: 2;
        }
        .z-footer-fx-canvas {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          z-index: 0;
          pointer-events: none;
          display: block;
        }
        .z-footer-fx-toggle {
          position: absolute;
          top: 16px;
          right: 18px;
          z-index: 3;
          width: 32px;
          height: 32px;
          border-radius: 50%;
          border: 1px solid rgba(255, 255, 255, 0.28);
          background: rgba(4, 23, 57, 0.45);
          backdrop-filter: blur(4px);
          color: rgba(255, 255, 255, 0.85);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          padding: 0;
          transition: background 0.2s, border-color 0.2s, transform 0.2s;
        }
        .z-footer-fx-toggle:hover {
          background: rgba(255, 255, 255, 0.12);
          border-color: rgba(255, 255, 255, 0.55);
          transform: scale(1.05);
        }
        .z-footer-fx-toggle svg {
          width: 12px;
          height: 12px;
          fill: currentColor;
        }
      `;
      document.head.appendChild(style);
    }

    footer.classList.add("z-footer-fx-host");

    const canvas = document.createElement("canvas");
    canvas.className = "z-footer-fx-canvas";
    canvas.setAttribute("aria-hidden", "true");
    footer.insertBefore(canvas, footer.firstChild);

    const ICON_PAUSE = `<svg viewBox="0 0 12 12"><rect x="2" y="1.5" width="2.6" height="9" rx="0.8"/><rect x="7.4" y="1.5" width="2.6" height="9" rx="0.8"/></svg>`;
    const ICON_PLAY = `<svg viewBox="0 0 12 12"><path d="M3 1.8l7.5 4.2L3 10.2z"/></svg>`;

    const btnToggle = document.createElement("button");
    btnToggle.type = "button";
    btnToggle.className = "z-footer-fx-toggle";
    btnToggle.setAttribute("aria-label", "Pausar animação do rodapé");
    btnToggle.title = "Pausar animação";
    btnToggle.innerHTML = ICON_PAUSE;
    footer.appendChild(btnToggle);

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let largura = 0;
    let altura = 0;
    let pausadoManual = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let visivelNaTela = true;
    let rafId = null;
    let tempo = 0;

    if (pausadoManual) {
      btnToggle.innerHTML = ICON_PLAY;
      btnToggle.title = "Retomar animação";
    }

    // Névoas suaves de fundo
    const nevoas = [
      { rx: 0.22, ry: 0.45, raio: 0.42, velX: 0.00035, velY: 0.00022, fase: 0.4, cor: "rgba(28, 72, 148, 0.8)" },
      { rx: 0.65, ry: 0.55, raio: 0.46, velX: -0.00028, velY: 0.00018, fase: 2.1, cor: "rgba(19, 54, 118, 0.7)" },
      { rx: 0.42, ry: 0.30, raio: 0.32, velX: 0.00022, velY: -0.00025, fase: 4.0, cor: "rgba(229, 196, 120, 0.2)" }
    ];

    // Partículas flutuantes
    const particulas = Array.from({ length: 34 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.7 + Math.random() * 1.5,
      vy: 0.00012 + Math.random() * 0.00028,
      vx: (Math.random() - 0.5) * 0.00012,
      alpha: 0.18 + Math.random() * 0.45,
      fase: Math.random() * Math.PI * 2,
      dourada: Math.random() < 0.3
    }));

    function redimensionar() {
      const rect = footer.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      largura = Math.max(1, rect.width);
      altura = Math.max(1, rect.height);
      canvas.width = Math.round(largura * dpr);
      canvas.height = Math.round(altura * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      desenharFrame();
    }

    function desenharArcoLuz(deslocX, curva, larguraLinha, opacidade) {
      const grad = ctx.createLinearGradient(deslocX - 40, 0, deslocX + 120, altura);
      grad.addColorStop(0, "rgba(255, 255, 255, 0)");
      grad.addColorStop(0.5, `rgba(210, 228, 255, ${opacidade})`);
      grad.addColorStop(1, "rgba(255, 255, 255, 0)");

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(deslocX + 110, -20);
      ctx.quadraticCurveTo(deslocX - curva, altura * 0.5, deslocX - 60, altura + 20);
      ctx.strokeStyle = grad;
      ctx.lineWidth = larguraLinha;
      ctx.stroke();
      ctx.restore();
    }

    function desenharFrame() {
      // Base azul-marinho profunda
      const bg = ctx.createLinearGradient(0, 0, largura, altura);
      bg.addColorStop(0, "#03122c");
      bg.addColorStop(0.5, "#041739");
      bg.addColorStop(1, "#061d46");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, largura, altura);

      // Névoa volumétrica lenta
      nevoas.forEach((n) => {
        const cx = largura * (n.rx + Math.sin(tempo * n.velX * 60 + n.fase) * 0.08);
        const cy = altura * (n.ry + Math.cos(tempo * n.velY * 60 + n.fase) * 0.12);
        const r = Math.max(largura, altura) * n.raio;
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        grad.addColorStop(0, n.cor);
        grad.addColorStop(1, "rgba(4, 23, 57, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, largura, altura);
      });

      // Feixes curvos sutis (reflexo de vidro/névoa)
      const drift1 = Math.sin(tempo * 0.006) * 28;
      const drift2 = Math.cos(tempo * 0.0045) * 34;
      desenharArcoLuz(largura * 0.12 + drift1, 35, 1.4, 0.14);
      desenharArcoLuz(largura * 0.28 - drift2 * 0.6, 55, 1.0, 0.09);
      desenharArcoLuz(largura * 0.39 + drift2, 48, 2.2, 0.11);

      // Partículas suaves
      particulas.forEach((p) => {
        if (!pausadoManual && visivelNaTela) {
          p.y -= p.vy;
          p.x += p.vx;
          if (p.y < -0.05) { p.y = 1.05; p.x = Math.random(); }
          if (p.x < -0.05) p.x = 1.05;
          if (p.x > 1.05) p.x = -0.05;
        }
        const brilho = p.alpha * (0.65 + 0.35 * Math.sin(tempo * 0.03 + p.fase));
        ctx.beginPath();
        ctx.arc(p.x * largura, p.y * altura, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.dourada
          ? `rgba(229, 196, 120, ${brilho})`
          : `rgba(220, 235, 255, ${brilho})`;
        ctx.fill();
      });
    }

    function loop() {
      if (pausadoManual || !visivelNaTela) {
        rafId = null;
        return;
      }
      tempo += 1;
      desenharFrame();
      rafId = requestAnimationFrame(loop);
    }

    function iniciarLoop() {
      if (!rafId && !pausadoManual && visivelNaTela) {
        rafId = requestAnimationFrame(loop);
      }
    }

    btnToggle.addEventListener("click", () => {
      pausadoManual = !pausadoManual;
      btnToggle.innerHTML = pausadoManual ? ICON_PLAY : ICON_PAUSE;
      btnToggle.setAttribute("aria-label", pausadoManual ? "Retomar animação do rodapé" : "Pausar animação do rodapé");
      btnToggle.title = pausadoManual ? "Retomar animação" : "Pausar animação";
      if (!pausadoManual) iniciarLoop();
    });

    if ("ResizeObserver" in window) {
      new ResizeObserver(redimensionar).observe(footer);
    } else {
      window.addEventListener("resize", redimensionar);
    }

    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        visivelNaTela = entries[0].isIntersecting;
        if (visivelNaTela) iniciarLoop();
      }, { threshold: 0.01 }).observe(footer);
    }

    redimensionar();
    iniciarLoop();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", montar);
  } else {
    montar();
  }
})();