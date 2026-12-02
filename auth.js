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