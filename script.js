/* =====================================================
   TRAVA DE MANUTENÇÃO
   Mude para true para pausar o site | false para normal
   ===================================================== */
const MODO_MANUTENCAO = true;

const isLocal =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1";

if (MODO_MANUTENCAO && !isLocal && !window.location.pathname.includes("manutencao.html")) {
  window.location.replace("manutencao.html");
}



/* =====================================================
   CONFIGURAÇÕES GLOBAIS
   ===================================================== */
const categoriaGrid = document.getElementById("categoriaGrid");
const perfumeGrid = categoriaGrid
  ? null
  : (document.getElementById("perfumeGrid") || document.getElementById("grid-produtos") || document.querySelector(".product-grid"));

const brandColumns = document.getElementById("brandColumns");
const searchInput = document.getElementById("searchInput");
const brandPanel = document.querySelector(".brand-panel");
const brandsToggle = document.getElementById("brandsToggle");
const homeLink = document.getElementById("homeLink");
const categoryButtons = perfumeGrid ? (document.querySelectorAll(".category-btn") || []) : [];

let perfumes = [];
let currentCategory = "TODAS";
const LIMITE_POR_GRUPO_HOME = 10;
window.WHATSAPP_NUMBER = "5531991668430";

const CATEGORIAS_META = {
  ARABE: {
    titulo: "Perfumaria Árabe",
    subtitulo: "Alta fixação, projeção marcante e sofisticação oriental"
  },
  DESIGNER: {
    titulo: "Perfumaria Designer",
    subtitulo: "Os grandes clássicos importados das principais grifes"
  },
  NICHO: {
    titulo: "Perfumaria de Nicho",
    subtitulo: "Fragrâncias exclusivas com matérias-primas raras"
  },
  BODYSPLASH: {
    titulo: "Body Splash",
    subtitulo: "Fragrâncias leves e refrescantes para o dia a dia"
  },
  KITS: {
    titulo: "Kits de Perfume",
    subtitulo: "Combinações completas perfeitas para presentear"
  },
  TESTER: {
    titulo: "Perfumes Tester",
    subtitulo: "Fragrâncias originais com o melhor custo-benefício"
  },
  CREMES: {
    titulo: "Cremes",
    subtitulo: "Hidratação e cuidado corporal"
  },
  SKINCARE: {
    titulo: "Skincare",
    subtitulo: "Cuidados diários para a pele"
  },
  CAPILAR: {
    titulo: "Tratamento Capilar",
    subtitulo: "Cuidado, brilho e nutrição para os cabelos"
  },
  OUTROS: {
    titulo: "Outros Destaques",
    subtitulo: "Seleção especial Zeidan Parfum"
  }
};

/* --- 1. OBSERVADOR DE SCROLL (ANIMAÇÃO) --- */
const cardObserver = new IntersectionObserver((entries, observer) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    }
  });
}, { root: null, threshold: 0.1, rootMargin: "0px 0px -50px 0px" });

/* =====================================================
   FUNÇÕES AUXILIARES
   ===================================================== */
function normalizeCat(value) {
  return (value || "").toString().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
}

function detectarGenero(produto) {
  const textoCompleto = (
    (produto.Produto || "") + " " +
    (produto.Familia || "") + " " +
    (produto.Descricao || "") + " " +
    (produto["Gênero"] || produto.Genero || "")
  ).toLowerCase();

  if (textoCompleto.includes("compartilhável") || textoCompleto.includes("unissex") || textoCompleto.includes("shared")) return "UNISSEX";
  if (textoCompleto.includes("feminino") || textoCompleto.includes("woman") || textoCompleto.includes("femme") || textoCompleto.includes("pour elle")) return "FEMININO";
  if (textoCompleto.includes("masculino") || textoCompleto.includes("homem") || textoCompleto.includes("homme") || textoCompleto.includes("pour homme")) return "MASCULINO";
  return "UNISSEX";
}

function obterGeneroNormalizado(p) {
  let rawGender = p["Gênero"] || p["Genero"] || "";
  if (!rawGender) rawGender = detectarGenero(p);
  const norm = normalizeCat(rawGender).trim();
  if (norm.includes("COMPARTILH") || norm.includes("UNISSEX")) return "UNISSEX";
  if (norm.includes("FEMIN")) return "FEMININO";
  if (norm.includes("MASCUL")) return "MASCULINO";
  return "UNISSEX";
}

function extrairPrecoNumero(precoTexto) {
  if (!precoTexto) return 0;
  const limpo = precoTexto.toString().replace("R$", "").replace(/\./g, "").replace(",", ".").trim();
  const num = parseFloat(limpo);
  return isNaN(num) ? 0 : num;
}

function classificarGrupoVitrine(p) {
  const catJSON = normalizeCat(p.Categoria || "").trim();
  const brand = normalizeCat(p.Marca || "").trim();

  if (catJSON.includes("KIT")) return "KITS";
  if (catJSON.includes("TESTER")) return "TESTER";
  if (catJSON.includes("BODY") || catJSON.includes("SPLASH")) return "BODYSPLASH";
  if (catJSON.includes("CAPILAR") || catJSON.includes("CABELO") || catJSON.includes("TRATAMENTO")) return "CAPILAR";
  if (catJSON.includes("CREME") || catJSON.includes("HIDRATANTE")) return "CREMES";
  if (catJSON.includes("SKINCARE")) return "SKINCARE";
  if (catJSON.includes("ARABE")) return "ARABE";
  if (catJSON.includes("NICHO")) return "NICHO";
  if (catJSON.includes("DESIGNER")) return "DESIGNER";

  if (["LATTAFA", "AL HARAMAIN", "AFNAN", "ARMAF", "MAISON ALHAMBRA", "ORIENTICA", "FRENCH AVENUE", "RAYHAAN", "AL WATANIAH"].includes(brand)) return "ARABE";
  if (["CREED", "PARFUMS DE MARLY", "XERJOFF", "ROJA", "AMOUAGE", "NISHANE", "SOSPIRO", "MAISON FRANCIS KURKDJIAN"].includes(brand)) return "NICHO";
  if (["DIOR", "CHANEL", "YVES SAINT LAURENT", "JEAN PAUL GAULTIER", "CAROLINA HERRERA", "PACO RABANNE", "GIORGIO ARMANI", "DOLCE & GABBANA", "ISSEY MIYAKE", "LANCOME", "VERSACE", "PRADA", "GIVENCHY"].includes(brand)) return "DESIGNER";

  return "OUTROS";
}
/* =====================================================
   LÓGICA DO CARRINHO
   ===================================================== */
let carrinho = JSON.parse(localStorage.getItem('carrinhoZeidan')) || [];

window.adicionarAoCarrinho = function (marca, produto, preco, botao) {
  carrinho.push({ marca, produto, preco });
  window.rastrearEvento("add_to_cart", { item_name: produto, value: extrairPrecoNumero(preco), currency: "BRL" });
  atualizarCarrinhoUI();

  const modalCarrinho = document.getElementById('cart-modal');
  if (modalCarrinho && modalCarrinho.style.display !== 'flex' && window.toggleCart) {
    window.toggleCart();
  }

  const cartIcon = document.querySelector('.cart-floating-btn i') || document.getElementById('cart-btn');
  if (cartIcon) {
    cartIcon.style.transition = "transform 0.2s, color 0.2s";
    cartIcon.style.transform = "scale(1.4)";
    cartIcon.style.color = "#2ecc71";
    setTimeout(() => {
      cartIcon.style.transform = "scale(1)";
      cartIcon.style.color = "";
    }, 300);
  }

  if (botao) {
    const textoOriginal = botao.innerHTML;
    const estiloOriginal = botao.getAttribute("style");
    botao.innerHTML = 'Adicionado! <i class="fa-solid fa-check"></i>';
    botao.style.background = '#2ecc71';
    botao.style.color = '#fff';
    botao.style.border = '1px solid #2ecc71';
    botao.style.transform = 'scale(1.05)';
    setTimeout(() => {
      botao.innerHTML = textoOriginal;
      botao.setAttribute("style", estiloOriginal || "");
    }, 1500);
  }
};

window.removerDoCarrinho = function (index) {
  carrinho.splice(index, 1);
  atualizarCarrinhoUI();
};

window.toggleCart = function () {
  const modal = document.getElementById('cart-modal');
  const widgetZap = document.querySelector('.whatsapp-widget');

  if (!modal) return;

  if (modal.style.display === 'flex') {
    modal.style.display = 'none';
    if (widgetZap) widgetZap.style.display = 'block';
  } else {
    modal.style.display = 'flex';
    if (widgetZap) widgetZap.style.display = 'none';
    atualizarCarrinhoUI();
  }
};

window.cupomAtivo = JSON.parse(localStorage.getItem('zeidanCupom')) || null;
const API_CUPOM_URL = "https://zeidanparfum.vercel.app/api/validar-cupom";

window.rastrearEvento = function (evento, dados = {}) {
  try {
    if (typeof window.gtag === "function") {
      window.gtag("event", evento, dados);
    }
    if (typeof window.fbq === "function") {
      const mapaMeta = {
        add_to_cart: "AddToCart",
        begin_checkout: "InitiateCheckout",
        view_item: "ViewContent",
        search: "Search"
      };
      const metaEvt = mapaMeta[evento];
      if (metaEvt) window.fbq("track", metaEvt, dados);
    }
  } catch (e) { }
};

window.calcularTotaisCarrinho = function () {
  let subtotal = 0;
  carrinho.forEach(item => {
    subtotal += extrairPrecoNumero(item.preco);
  });

  let desconto = 0;
  if (window.cupomAtivo && subtotal > 0) {
    const min = Number(window.cupomAtivo.minimo || 0);
    if (subtotal >= min) {
      if (window.cupomAtivo.tipo === "percentual") {
        desconto = subtotal * (Number(window.cupomAtivo.valor) / 100);
      } else if (window.cupomAtivo.tipo === "fixo") {
        desconto = Math.min(subtotal, Number(window.cupomAtivo.valor));
      }
    }
  }

  const total = Math.max(0, subtotal - desconto);
  return { subtotal, desconto, total };
};

window.atualizarCarrinhoUI = function () {
  localStorage.setItem('carrinhoZeidan', JSON.stringify(carrinho));
  const container = document.getElementById('cart-items');
  const contador = document.getElementById('cart-count');
  const totalDisplay = document.getElementById('cart-total-value');
  const discountRow = document.getElementById('cart-discount-row');
  const discountCode = document.getElementById('cart-discount-code');
  const discountVal = document.getElementById('cart-discount-value');

  if (contador) {
    contador.innerText = carrinho.length;
    contador.style.display = carrinho.length > 0 ? 'flex' : 'none';
  }

  if (!container) return;

  if (carrinho.length === 0) {
    container.innerHTML = '<div style="text-align:center; padding:40px 20px; color:#888;"><i class="fa-solid fa-basket-shopping" style="font-size:40px; margin-bottom:10px; opacity:0.5;"></i><p>Sua sacola está vazia.</p></div>';
    if (totalDisplay) totalDisplay.innerText = "R$ 0,00";
    if (discountRow) discountRow.style.display = "none";
    return;
  }

  let html = '';
  carrinho.forEach((item, index) => {
    let nomeExibicao = item.produto || item.nome || "Produto";
    html += `
      <div class="cart-item" style="display:flex; justify-content:space-between; align-items:center; padding:15px 0; border-bottom:1px solid #eee;">
        <div style="flex:1; padding-right:10px;">
          <div style="font-size:10px; color:#999; text-transform:uppercase; font-weight:700; margin-bottom:2px;">
            ${item.marca}
          </div>
          <div style="font-weight:600; font-size:13px; color:#000; line-height:1.3;">
            ${nomeExibicao}
          </div>
        </div>
        <div style="text-align:right; display:flex; flex-direction:column; align-items:flex-end; gap:5px;">
          <div style="font-weight:700; color:#333; font-size:14px;">${item.preco}</div>
          <button onclick="window.removerDoCarrinho(${index})" style="color:#ff4757; background:none; border:none; font-size:11px; cursor:pointer; text-decoration:underline; padding:0;">
            Remover
          </button>
        </div>
      </div>
    `;
  });

  container.innerHTML = html;

  const { desconto, total } = window.calcularTotaisCarrinho();
  if (discountRow && discountCode && discountVal) {
    if (window.cupomAtivo && desconto > 0) {
      discountRow.style.display = "flex";
      discountCode.innerText = window.cupomAtivo.codigo;
      discountVal.innerText = "- " + desconto.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    } else {
      discountRow.style.display = "none";
    }
  }

  if (totalDisplay) {
    totalDisplay.innerText = total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
};

window.aplicarCupom = async function () {
  const input = document.getElementById("inputCupom");
  const feedback = document.getElementById("cupomFeedback");
  const btn = document.getElementById("btnAplicarCupom");
  const codigo = (input?.value || "").trim().toUpperCase();

  if (!codigo) {
    if (feedback) {
      feedback.className = "cart-coupon-msg err";
      feedback.innerHTML = "<span>Digite um cupom.</span>";
    }
    return;
  }

  const { subtotal } = window.calcularTotaisCarrinho();
  if (btn) { btn.disabled = true; btn.textContent = "..."; }

  try {
    const resp = await fetch(API_CUPOM_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ codigo, subtotal })
    });
    const data = await resp.json();

    if (!resp.ok || !data.valido) {
      window.cupomAtivo = null;
      localStorage.removeItem('zeidanCupom');
      if (feedback) {
        feedback.className = "cart-coupon-msg err";
        feedback.innerHTML = `<span>${data.error || "Cupom inválido."}</span>`;
      }
    } else {
      window.cupomAtivo = data.cupom;
      localStorage.setItem('zeidanCupom', JSON.stringify(data.cupom));
      if (feedback) {
        feedback.className = "cart-coupon-msg ok";
        feedback.innerHTML = `
          <span>Cupom ${data.cupom.codigo} aplicado!</span>
          <button type="button" onclick="removerCupom()" style="background:none;border:none;color:#e11d48;font-size:11px;cursor:pointer;text-decoration:underline;padding:0;">Remover</button>
        `;
      }
    }
    window.atualizarCarrinhoUI();
  } catch (err) {
    if (feedback) {
      feedback.className = "cart-coupon-msg err";
      feedback.innerHTML = "<span>Erro ao validar cupom.</span>";
    }
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "Aplicar"; }
  }
};

window.removerCupom = function () {
  window.cupomAtivo = null;
  localStorage.removeItem('zeidanCupom');
  const input = document.getElementById("inputCupom");
  const feedback = document.getElementById("cupomFeedback");
  if (input) input.value = "";
  if (feedback) feedback.innerHTML = "";
  window.atualizarCarrinhoUI();
};

window.finalizarNoZap = function () {
  if (carrinho.length === 0) return alert("Sua sacola está vazia!");
  const { subtotal, desconto, total } = window.calcularTotaisCarrinho();

  window.rastrearEvento("begin_checkout", { value: total, currency: "BRL" });

  let mensagem = "Olá Zeidan! Gostaria de verificar a disponibilidade destes perfumes:\n\n";
  carrinho.forEach(item => {
    mensagem += `▪️ *${item.produto}* (${item.marca}) - ${item.preco}\n`;
  });

  if (window.cupomAtivo && desconto > 0) {
    mensagem += `\n🏷️ *Cupom aplicado:* ${window.cupomAtivo.codigo} (- ${desconto.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })})`;
  }

  mensagem += `\n💰 *Total:* ${total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`;
  mensagem += `\n\nAguardo a confirmação e o link de pagamento!`;
  window.open(`https://wa.me/${window.WHATSAPP_NUMBER}?text=${encodeURIComponent(mensagem)}`, '_blank');
};

window.toggleFavorito = function (nomeProduto, btn) {
  if (typeof event !== "undefined" && event) event.stopPropagation();
  let favoritos = JSON.parse(localStorage.getItem('zeidanFavoritos')) || [];
  const icon = btn ? btn.querySelector('i') : null;

  if (favoritos.includes(nomeProduto)) {
    favoritos = favoritos.filter(f => f !== nomeProduto);
    if (btn) btn.classList.remove('active');
    if (icon) { icon.classList.remove('fa-solid'); icon.classList.add('fa-regular'); }
    if (typeof window.zeidanRemoverFavorito === "function") {
      window.zeidanRemoverFavorito(nomeProduto);
    }
  } else {
    favoritos.push(nomeProduto);
    if (btn) btn.classList.add('active');
    if (icon) {
      icon.classList.remove('fa-regular');
      icon.classList.add('fa-solid');
      icon.style.transform = "scale(1.3)";
      setTimeout(() => icon.style.transform = "scale(1)", 200);
    }
    if (typeof window.zeidanSalvarFavorito === "function") {
      window.zeidanSalvarFavorito(nomeProduto);
    }
  }
  localStorage.setItem('zeidanFavoritos', JSON.stringify(favoritos));
  window.atualizarFavoritosUI();
};

/* =====================================================
   CARREGAMENTO PRINCIPAL
   ===================================================== */
async function loadPerfumes() {
  try {
    const response = await fetch("data.json?" + new Date().getTime());
    perfumes = await response.json();

    if (brandColumns) populateBrandColumns();

    // 1. Página de Categoria dedicada (categoria.html)
    if (categoriaGrid) {
      initPaginaCategoria();
    }

    // 2. Home (index.html)
    if (perfumeGrid) {
      const marcaSalva = localStorage.getItem("marcaSelecionada");

      if (marcaSalva) {
        renderCards(marcaSalva, "", "TODAS");
        localStorage.removeItem("marcaSelecionada");
      } else {
        renderCards("TODAS", "", "TODAS");
      }
    }

    if (window.atualizarCarrinhoUI) window.atualizarCarrinhoUI();

    if (window.atualizarFavoritosUI) window.atualizarFavoritosUI();
    initAutocompleteBusca();

    // 3. Página de Produto (produto.html)
    const paramsDaUrl = new URLSearchParams(window.location.search);
    const id = paramsDaUrl.get('id');

    if (id && !categoriaGrid) {
      let p = perfumes.find(item => item.id_slug === id);

      if (!p) {
        const idDecodificado = decodeURIComponent(id);
        p = perfumes.find(item => item.Produto === idDecodificado);
      }
      if (!p) {
        const idLimpo = id.toLowerCase().replace(/-/g, ' ');
        p = perfumes.find(item => (item.Produto || "").toLowerCase() === idLimpo);
      }

      if (p) {

        window.rastrearEvento("view_item", {
        item_name: p.Produto,
        value: extrairPrecoNumero(p.Preco_Venda),
        currency: "BRL"
        });

        if (document.getElementById('product-detail-name'))
          document.getElementById('product-detail-name').innerText = p.Produto;

        if (document.getElementById('product-detail-desc'))
          document.getElementById('product-detail-desc').innerText = p.Descricao || "";

        const priceEl = document.getElementById('product-detail-price');
        if (priceEl) priceEl.innerText = p.Preco_Venda;

        const brandEl = document.getElementById('product-detail-brand');
        if (brandEl) {
          brandEl.innerText = p.Marca;
          brandEl.style.cursor = "pointer";
          brandEl.style.textDecoration = "underline";

          brandEl.onclick = function (e) {
            e.preventDefault();
            localStorage.setItem("marcaSelecionada", p.Marca);
            window.location.href = "index.html";
          };
        }

        if (window.montarGaleria) window.montarGaleria(p);

        let containerSeletor = document.getElementById('seletor-tamanho');
        if (!containerSeletor) {
          containerSeletor = document.createElement('div');
          containerSeletor.id = "seletor-tamanho";
          containerSeletor.className = "size-selector-container";
          if (priceEl) priceEl.parentNode.insertBefore(containerSeletor, priceEl.nextSibling);
        }
        containerSeletor.innerHTML = "";

        let precoAtual = p.Preco_Venda;
        let tamanhoNome = "";
        let opcoes = [];
        let tamanhoOriginal = "Padrão";
        const match = p.Produto.match(/(\d+\s?[Mm][Ll])/);
        if (match) tamanhoOriginal = match[0];

        opcoes.push({ tamanho: tamanhoOriginal, preco: p.Preco_Venda, original: true });

        if (p.Variacoes && Array.isArray(p.Variacoes)) {
          p.Variacoes.forEach(v => opcoes.push(v));
        }

        if (opcoes.length > 1) {
          opcoes.forEach((opcao, index) => {
            const btn = document.createElement('button');
            btn.className = 'size-btn';
            btn.innerText = opcao.tamanho;
            if (index === 0) btn.classList.add('active');

            btn.onclick = function () {
              document.querySelectorAll('.size-btn').forEach(b => b.classList.remove('active'));
              this.classList.add('active');
              if (priceEl) priceEl.innerText = opcao.preco;
              precoAtual = opcao.preco;
              tamanhoNome = opcao.original ? "" : opcao.tamanho;
            };
            containerSeletor.appendChild(btn);
          });
        }

        const btnAcao = document.getElementById('produtoWhatsapp') || document.querySelector('.product-buy-btn');
        if (btnAcao) {
          btnAcao.onclick = function (e) {
            if (e) e.preventDefault();
            const marcaSafe = (p.Marca || "").replace(/'/g, " ");
            let nomeFinal = (p.Produto || "").replace(/'/g, " ");
            if (tamanhoNome !== "") nomeFinal += ` - ${tamanhoNome}`;
            if (window.adicionarAoCarrinho) window.adicionarAoCarrinho(marcaSafe, nomeFinal, precoAtual, this);
          };
        }
        const errorMsg = document.querySelector('.product-not-found-msg');
        if (errorMsg) errorMsg.style.display = 'none';
      }
    }
  } catch (error) {
    console.error("Erro CRÍTICO no loadPerfumes:", error);
  }
}

/* =====================================================
   COMPONENTES DA VITRINE (DIVISORES, BANNERS E CARDS)
   ===================================================== */
function criarDivisorCategoria(chave, titulo, subtitulo) {
  const el = document.createElement("div");
  el.className = "vitrine-divider";

  const temPagina = ["ARABE", "DESIGNER", "NICHO", "BODYSPLASH", "KITS", "TESTER", "CREMES", "SKINCARE", "CAPILAR"].includes(chave);
  const botaoVerTodos = temPagina
    ? `<a href="categoria.html?cat=${chave}" class="vitrine-divider-link">Ver todos <i class="fa-solid fa-arrow-right"></i></a>`
    : "";

  el.innerHTML = `
    <div class="vitrine-divider-info">
      <h3 class="vitrine-divider-title">${titulo}</h3>
      <p class="vitrine-divider-sub">${subtitulo}</p>
    </div>
    ${botaoVerTodos}
  `;
  return el;
}

function criarBannerConsultor() {
  const el = document.createElement("div");
  el.className = "vitrine-banner vitrine-banner-navy";
  el.innerHTML = `
    <div class="vitrine-banner-text">
      <div class="vitrine-banner-icon"><i class="fa-solid fa-wand-magic-sparkles"></i></div>
      <div>
        <h3>Em dúvida de qual perfume escolher?</h3>
        <p>Responda 3 perguntas rápidas no nosso Consultor Olfativo e descubra os matches perfeitos para o seu estilo.</p>
      </div>
    </div>
    <div class="vitrine-banner-actions">
      <a href="consultor.html" class="vitrine-btn-gold">Descobrir meu perfume</a>
    </div>
  `;
  return el;
}

function criarBannerEncomenda() {
  const el = document.createElement("div");
  el.className = "vitrine-banner vitrine-banner-light";
  el.innerHTML = `
    <div class="vitrine-banner-text">
      <div class="vitrine-banner-icon"><i class="fa-solid fa-box-open"></i></div>
      <div>
        <h3>Não achou o perfume que procura?</h3>
        <p>Trabalhamos sob encomenda com diversas fragrâncias importadas. Fale com a equipe ou entenda as notas no Guia Olfativo.</p>
      </div>
    </div>
    <div class="vitrine-banner-actions">
      <a href="https://wa.me/5531991668430?text=Ol%C3%A1!%20Gostaria%20de%20encomendar%20um%20perfume." target="_blank" rel="noopener noreferrer" class="vitrine-btn-zap">
        <i class="fa-brands fa-whatsapp"></i> Encomendar no WhatsApp
      </a>
      <a href="guia.html" class="vitrine-btn-outline">Guia Olfativo</a>
    </div>
  `;
  return el;
}

function criarBannerAutocuidado() {
  const el = document.createElement("div");
  el.className = "vitrine-banner ritual-banner";

  const abas = {
    CORPO: {
      kicker: "CORPO • FIXAÇÃO PROLONGADA",
      titulo: "Pele hidratada segura o perfume por muito mais horas",
      texto: "Aplicar um creme hidratante antes das borrifadas cria uma barreira que reduz a evaporação da fragrância e potencializa o rastro.",
      btnTexto: "Ver Cremes",
      href: "categoria.html?cat=CREMES"
    },
    ROSTO: {
      kicker: "ROSTO • ROTINA DIÁRIA",
      titulo: "Cuidado facial simples que transforma a textura da pele",
      texto: "Limpeza suave, hidratação e proteção mantêm a pele equilibrada, luminosa e preparada para qualquer ocasião.",
      btnTexto: "Ver Skincare",
      href: "categoria.html?cat=SKINCARE"
    },
    CABELO: {
      kicker: "CABELO • BRILHO & NUTRIÇÃO",
      titulo: "Fios tratados, macios e perfumados o dia inteiro",
      texto: "Máscaras e óleos de tratamento devolvem o brilho natural, controlam o frizz e completam a sua assinatura pessoal.",
      btnTexto: "Ver Tratamento Capilar",
      href: "categoria.html?cat=CAPILAR"
    }
  };

  el.innerHTML = `
    <div class="ritual-left">
      <span class="ritual-badge">RITUAL DE AUTOCUIDADO</span>
      <div class="ritual-tabs">
        <button type="button" class="ritual-tab active" data-ritual="CORPO"><i class="fa-solid fa-droplet"></i> Corpo</button>
        <button type="button" class="ritual-tab" data-ritual="ROSTO"><i class="fa-solid fa-spa"></i> Rosto</button>
        <button type="button" class="ritual-tab" data-ritual="CABELO"><i class="fa-solid fa-wand-sparkles"></i> Cabelo</button>
      </div>
    </div>
    <div class="ritual-content">
      <span class="ritual-kicker">${abas.CORPO.kicker}</span>
      <h3 class="ritual-title">${abas.CORPO.titulo}</h3>
      <p class="ritual-desc">${abas.CORPO.texto}</p>
    </div>
    <div class="ritual-action">
      <a href="${abas.CORPO.href}" class="vitrine-btn-gold ritual-btn">${abas.CORPO.btnTexto} <i class="fa-solid fa-arrow-right"></i></a>
    </div>
  `;

  const btns = el.querySelectorAll(".ritual-tab");
  const kickerEl = el.querySelector(".ritual-kicker");
  const titleEl = el.querySelector(".ritual-title");
  const descEl = el.querySelector(".ritual-desc");
  const linkEl = el.querySelector(".ritual-btn");

  btns.forEach(btn => {
    btn.addEventListener("click", () => {
      btns.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const d = abas[btn.dataset.ritual];
      kickerEl.textContent = d.kicker;
      titleEl.textContent = d.titulo;
      descEl.textContent = d.texto;
      linkEl.href = d.href;
      linkEl.innerHTML = `${d.btnTexto} <i class="fa-solid fa-arrow-right"></i>`;
    });
  });

  return el;
}


function criarCardProduto(p, favoritos) {
  const card = document.createElement("article");
  const catClass = normalizeCat(p.Categoria || "").toLowerCase();
  const genClass = obterGeneroNormalizado(p).toLowerCase();

  card.className = `product-card ${catClass} ${genClass}`;

  let detalheHref = p.id_slug
    ? "produto.html?id=" + p.id_slug
    : (p.Produto ? "produto.html?id=" + encodeURIComponent(p.Produto) : null);

  const marcaSafe = (p.Marca || "").replace(/'/g, " ");
  const produtoSafe = (p.Produto || "").replace(/'/g, " ");
  const produtoAttr = (p.Produto || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  const precoSafe = p.Preco_Venda || "";

  const isFav = favoritos.includes(p.Produto);
  const heartClass = isFav ? "active" : "";
  const heartIcon = isFav ? "fa-solid fa-heart" : "fa-regular fa-heart";

  let valorParcela = "0,00";
  let valorPix = "";
  const precoNumero = extrairPrecoNumero(p.Preco_Venda);

  if (precoNumero > 0) {
    valorParcela = (precoNumero / 3).toFixed(2).replace('.', ',');
    valorPix = (precoNumero * 0.95).toFixed(2).replace('.', ',');
  }

  card.innerHTML = `
    <div class="product-image-wrap">
      <button class="wishlist-btn ${heartClass}" data-produto="${produtoAttr}" onclick="toggleFavorito(this.dataset.produto, this)">
        <i class="${heartIcon}"></i>
      </button>
      ${detalheHref ? `<a href="${detalheHref}" class="product-link">` : `<div class="product-link">`}
        ${p.Imagem ? `<img src="${p.Imagem}" alt="${p.Produto ?? ""}" class="product-image" />` : ""}
      ${detalheHref ? `</a>` : `</div>`}
    </div>

    ${detalheHref ? `<a href="${detalheHref}" class="product-link-text">` : ``}
      <div class="product-name">${p.Produto ?? ""}</div>
      <div class="product-meta">
        <span class="product-brand">${p.Marca ?? ""}</span>
        <div class="product-price-block">
          <span class="product-price">${p.Preco_Venda ?? ""}</span>
          <span class="product-installment">3x de R$ ${valorParcela} sem juros</span>
          ${valorPix ? `<span class="product-pix">R$ ${valorPix} com Pix</span>` : ""}
        </div>
      </div>
    ${detalheHref ? `</a>` : ``}

    <div class="product-actions">
      <button class="product-btn" onclick="window.adicionarAoCarrinho('${marcaSafe}', '${produtoSafe}', '${precoSafe}', this)">
        Comprar
      </button>
    </div>
  `;

  cardObserver.observe(card);
  return card;
}

/* =====================================================
   RENDERIZAÇÃO DA HOME (VITRINE DIVIDIDA + BANNERS)
   ===================================================== */
function renderCards(selectedBrand, searchTerm, category) {
  const grid = perfumeGrid;
  if (!grid || !Array.isArray(perfumes)) return;

  grid.innerHTML = "";

  const term = (searchTerm || "").trim().toLowerCase();
  const catFilter = normalizeCat(category || "TODAS");
  const favoritos = JSON.parse(localStorage.getItem('zeidanFavoritos')) || [];

  const filtered = perfumes.filter((p) => {
    const brand = p.Marca || "";
    const name = p.Produto || "";
    const price = (p.Preco_Venda || "").trim();
    const grupo = classificarGrupoVitrine(p);
    const genClass = obterGeneroNormalizado(p);

    if (!price) return false;

    const matchBrand = selectedBrand === "TODAS" || brand === selectedBrand;
    const matchText = `${name} ${brand}`.toLowerCase().includes(term);

    let matchCategory = false;
    if (catFilter === "TODAS") matchCategory = true;
    else if (["ARABE", "DESIGNER", "NICHO", "BODYSPLASH", "KITS", "TESTER", "CREMES", "SKINCARE", "CAPILAR"].includes(catFilter)) matchCategory = grupo === catFilter;
    else matchCategory = genClass === catFilter;

    return matchBrand && matchText && matchCategory;
  });

  const ordenados = [...filtered.filter((p) => p.Destaque === true), ...filtered.filter((p) => p.Destaque !== true)];
  const temFiltroTextoOuMarca = selectedBrand !== "TODAS" || term !== "";

  if (ordenados.length === 0) {
    grid.innerHTML = `<p style="grid-column: 1 / -1; text-align: center; color: #6b7280; padding: 30px 0;">Nenhum perfume encontrado.</p>`;
    return;
  }

    const ordemChaves = ["ARABE", "DESIGNER", "NICHO", "BODYSPLASH", "KITS", "TESTER", "CREMES", "SKINCARE", "CAPILAR", "OUTROS"];
  const gruposPrincipais = ["ARABE", "DESIGNER", "NICHO"];
  const gruposCuidados = ["CREMES", "SKINCARE", "CAPILAR"];

  const gruposAtivos = ordemChaves
    .map(chave => {
      const todosDoGrupo = ordenados.filter(p => classificarGrupoVitrine(p) === chave);
      const limiteSecundario = window.innerWidth <= 900 ? 6 : 5;
      const limite = gruposPrincipais.includes(chave) ? LIMITE_POR_GRUPO_HOME : limiteSecundario;
      const itensExibidos = temFiltroTextoOuMarca ? todosDoGrupo : todosDoGrupo.slice(0, limite);
      return {
        chave,
        titulo: CATEGORIAS_META[chave].titulo,
        subtitulo: CATEGORIAS_META[chave].subtitulo,
        itens: itensExibidos
      };
    })
    .filter(g => g.itens.length > 0);

  if (gruposAtivos.length > 1) {
    let bannerAutocuidadoInserido = false;

    gruposAtivos.forEach((grupo, idx) => {
      if (!bannerAutocuidadoInserido && gruposCuidados.includes(grupo.chave)) {
        grid.appendChild(criarBannerAutocuidado());
        bannerAutocuidadoInserido = true;
      }

      grid.appendChild(criarDivisorCategoria(grupo.chave, grupo.titulo, grupo.subtitulo));

      grupo.itens.forEach((p) => {
        grid.appendChild(criarCardProduto(p, favoritos));
      });

      if (idx === 0) {
        grid.appendChild(criarBannerConsultor());
      } else if (idx === 1) {
        grid.appendChild(criarBannerEncomenda());
      }
    });
    return;
  }


  ordenados.forEach((p, idx) => {
    grid.appendChild(criarCardProduto(p, favoritos));
    if (idx === 9 && ordenados.length > 10) {
      grid.appendChild(criarBannerConsultor());
    } else if (idx === 19 && ordenados.length > 20) {
      grid.appendChild(criarBannerEncomenda());
    }
  });
}

/* =====================================================
   PÁGINA DEDICADA DE CATEGORIA (categoria.html)
   ===================================================== */
function initPaginaCategoria() {
  const params = new URLSearchParams(window.location.search);
  const rawCat = normalizeCat(params.get("cat") || "ARABE").trim();
  const catAtual = CATEGORIAS_META[rawCat] ? rawCat : "ARABE";
  const meta = CATEGORIAS_META[catAtual];

  document.title = `${meta.titulo} | Zeidan Parfum`;

  const elBreadcrumb = document.getElementById("catBreadcrumb");
  const elTitle = document.getElementById("catPageTitle");
  const elSub = document.getElementById("catPageSubtitle");

  if (elBreadcrumb) elBreadcrumb.textContent = meta.titulo;
  if (elTitle) elTitle.textContent = meta.titulo;
  if (elSub) elSub.textContent = meta.subtitulo;
  if (searchInput) searchInput.placeholder = `Buscar em ${meta.titulo}...`;

  document.querySelectorAll(".cat-switch-btn").forEach(link => {
    link.classList.toggle("active", link.dataset.catLink === catAtual);
  });

  // Perfumes da categoria atual
  const baseCategoria = perfumes.filter(p =>
    (p.Preco_Venda || "").trim() !== "" && classificarGrupoVitrine(p) === catAtual
  );

  // Popula dropdown de marcas apenas com marcas desta categoria
  const brandSelect = document.getElementById("catBrandFilter");
  const sortSelect = document.getElementById("catSortFilter");
  const genderButtons = document.querySelectorAll(".cat-gender-filters .category-btn");

  if (brandSelect) {
    const marcasCat = [...new Set(baseCategoria.map(p => (p.Marca || "").trim()).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b));

    brandSelect.innerHTML = `<option value="TODAS">Todas as marcas</option>`;
    marcasCat.forEach(marca => {
      const opt = document.createElement("option");
      opt.value = marca;
      opt.textContent = marca;
      brandSelect.appendChild(opt);
    });
  }

  let filtroGenero = "TODOS";
  let filtroMarca = "TODAS";
  let filtroBusca = "";
  let ordenacao = "DESTAQUES";

  function renderCategoria() {
    if (!categoriaGrid) return;
    categoriaGrid.innerHTML = "";

    const favoritos = JSON.parse(localStorage.getItem('zeidanFavoritos')) || [];
    const termo = filtroBusca.trim().toLowerCase();

    let lista = baseCategoria.filter(p => {
      if (filtroGenero !== "TODOS" && obterGeneroNormalizado(p) !== filtroGenero) return false;
      if (filtroMarca !== "TODAS" && (p.Marca || "").trim() !== filtroMarca) return false;
      if (termo && !`${p.Produto || ""} ${p.Marca || ""}`.toLowerCase().includes(termo)) return false;
      return true;
    });

    if (ordenacao === "MENOR_PRECO") {
      lista.sort((a, b) => extrairPrecoNumero(a.Preco_Venda) - extrairPrecoNumero(b.Preco_Venda));
    } else if (ordenacao === "MAIOR_PRECO") {
      lista.sort((a, b) => extrairPrecoNumero(b.Preco_Venda) - extrairPrecoNumero(a.Preco_Venda));
    } else if (ordenacao === "AZ") {
      lista.sort((a, b) => (a.Produto || "").localeCompare(b.Produto || ""));
    } else {
      lista = [...lista.filter(p => p.Destaque === true), ...lista.filter(p => p.Destaque !== true)];
    }

    if (lista.length === 0) {
      categoriaGrid.innerHTML = `<p style="grid-column: 1 / -1; text-align: center; color: #6b7280; padding: 40px 0;">Nenhum perfume encontrado com esses filtros.</p>`;
      return;
    }

    lista.forEach((p, idx) => {
      categoriaGrid.appendChild(criarCardProduto(p, favoritos));
      if (idx === 9 && lista.length > 10) {
        categoriaGrid.appendChild(criarBannerConsultor());
      } else if (idx === 19 && lista.length > 20) {
        categoriaGrid.appendChild(criarBannerEncomenda());
      }
    });
  }

  genderButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      genderButtons.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      filtroGenero = btn.dataset.gender || "TODOS";
      renderCategoria();
    });
  });

  if (brandSelect) {
    brandSelect.addEventListener("change", (e) => {
      filtroMarca = e.target.value;
      renderCategoria();
    });
  }

  if (sortSelect) {
    sortSelect.addEventListener("change", (e) => {
      ordenacao = e.target.value;
      renderCategoria();
    });
  }

  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      filtroBusca = e.target.value;
      renderCategoria();
    });
  }

  renderCategoria();
}



/* =====================================================
   RENDERIZAR HISTÓRICO (VISTOS RECENTEMENTE)
   ===================================================== */
function renderizarHistorico() {
  const container = document.getElementById('historicoGrid');
  const section = document.getElementById('historico-section');

  if (!container || !section) return;

  const historico = JSON.parse(localStorage.getItem('zeidanHistorico')) || [];

  if (historico.length === 0) {
    section.style.display = 'none';
    return;
  }

  section.style.display = 'block';
  container.innerHTML = '';

  historico.forEach(p => {
    const card = document.createElement("article");
    card.className = `product-card`;

    let detalheHref = p.id_slug ? "produto.html?id=" + p.id_slug : "produto.html?id=" + encodeURIComponent(p.Produto);

    const marcaSafe = (p.Marca || "").replace(/'/g, " ");
    const produtoSafe = (p.Produto || "").replace(/'/g, " ");
    const produtoAttr = (p.Produto || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;");  
    const precoSafe = p.Preco_Venda || "";

    let favoritos = JSON.parse(localStorage.getItem('zeidanFavoritos')) || [];
    const isFav = favoritos.includes(p.Produto);
    const heartClass = isFav ? "active" : "";
    const heartIcon = isFav ? "fa-solid fa-heart" : "fa-regular fa-heart";

    let valorParcela = "0,00";
    let valorPix = "";
    const precoNumero = extrairPrecoNumero(p.Preco_Venda);
    if (precoNumero > 0) {
      valorParcela = (precoNumero / 3).toFixed(2).replace('.', ',');
      valorPix = (precoNumero * 0.95).toFixed(2).replace('.', ',');
    }

    card.innerHTML = `
      <div class="product-image-wrap">
        <button class="wishlist-btn ${heartClass}" data-produto="${produtoAttr}" onclick="toggleFavorito(this.dataset.produto, this)">
          <i class="${heartIcon}"></i>
        </button>
        <a href="${detalheHref}" class="product-link">
          ${p.Imagem ? `<img src="${p.Imagem}" alt="${p.Produto}" class="product-image" />` : ""}
        </a>
      </div>

      <a href="${detalheHref}" class="product-link-text">
        <div class="product-name">${p.Produto}</div>
        <div class="product-meta">
          <span class="product-brand">${p.Marca}</span>
          <div class="product-price-block">
            <span class="product-price">${p.Preco_Venda}</span>
            <span class="product-installment">3x de R$ ${valorParcela} sem juros</span>
            ${valorPix ? `<span class="product-pix">R$ ${valorPix} com Pix</span>` : ""}
          </div>
        </div>
      </a>

      <div class="product-actions">
        <button class="product-btn" onclick="window.adicionarAoCarrinho('${marcaSafe}', '${produtoSafe}', '${precoSafe}', this)">
          Comprar
        </button>
      </div>
    `;

    cardObserver.observe(card);
    container.appendChild(card);
  });
}

/* =====================================================
   PAINEL DE MARCAS E MENU
   ===================================================== */
function populateBrandColumns() {
  const brandsWithPrice = perfumes.filter((p) => (p.Preco_Venda || "").trim() !== "").map((p) => p.Marca || "");
  const brands = [...new Set(brandsWithPrice)].filter((b) => b && b.trim() !== "").sort((a, b) => a.localeCompare(b));
  const columns = 4;
  const perColumn = Math.ceil(brands.length / columns);
  brandColumns.innerHTML = "";

  for (let i = 0; i < columns; i++) {
    const ul = document.createElement("ul");
    const slice = brands.slice(i * perColumn, (i + 1) * perColumn);
    slice.forEach((brand) => {
      const li = document.createElement("li");
      li.textContent = brand;
      li.addEventListener("click", () => {
        if (perfumeGrid) {
          renderCards(brand, searchInput ? searchInput.value : "", currentCategory);
          const produtos = document.getElementById("produtos");
          if (produtos) produtos.scrollIntoView({ behavior: "smooth" });
        } else {
          localStorage.setItem("abrirMarcas", "0");
          localStorage.setItem("marcaSelecionada", brand);
          window.location.href = "index.html";
        }
        closeBrandPanel();
      });
      ul.appendChild(li);
    });
    brandColumns.appendChild(ul);
  }
}

const categoryPanel = document.getElementById("categoryPanel");
const categoriesToggle = document.getElementById("categoriesToggle");

function openBrandPanel() {
  closeCategoryPanel();
  if (brandPanel) brandPanel.classList.add("open");
}
function closeBrandPanel() {
  if (brandPanel) brandPanel.classList.remove("open");
}

function openCategoryPanel() {
  closeBrandPanel();
  if (categoryPanel) categoryPanel.classList.add("open");
}
function closeCategoryPanel() {
  if (categoryPanel) categoryPanel.classList.remove("open");
}

if (brandsToggle && brandPanel) {
  brandsToggle.addEventListener("click", () => {
    if (brandPanel.classList.contains("open")) closeBrandPanel();
    else openBrandPanel();
  });
}

if (categoriesToggle && categoryPanel) {
  categoriesToggle.addEventListener("click", () => {
    if (categoryPanel.classList.contains("open")) closeCategoryPanel();
    else openCategoryPanel();
  });
}

document.addEventListener("click", (e) => {
  if (brandPanel && brandsToggle && !brandPanel.contains(e.target) && !brandsToggle.contains(e.target)) {
    closeBrandPanel();
  }
  if (categoryPanel && categoriesToggle && !categoryPanel.contains(e.target) && !categoriesToggle.contains(e.target)) {
    closeCategoryPanel();
  }
});

if (homeLink && perfumeGrid) {
  homeLink.addEventListener("click", () => {
    if (searchInput) searchInput.value = "";
    currentCategory = "TODAS";
    categoryButtons.forEach((btn) => btn.classList.toggle("active", btn.dataset.cat === "TODAS"));
    renderCards("TODAS", "", currentCategory);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

if (searchInput && perfumeGrid) {
  searchInput.addEventListener("input", (e) => renderCards("TODAS", e.target.value, currentCategory));
}

if (categoryButtons.length && perfumeGrid) {
  categoryButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const catNorm = normalizeCat(btn.dataset.cat).trim();

      // Árabe, Designer e Nicho abrem a página dedicada com filtros
      if (["ARABE", "DESIGNER", "NICHO", "BODYSPLASH", "KITS", "TESTER", "CREMES", "SKINCARE", "CAPILAR"].includes(catNorm)) {
  window.location.href = `categoria.html?cat=${catNorm}`;
  return;
}

      categoryButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentCategory = btn.dataset.cat;
      renderCards("TODAS", searchInput ? searchInput.value : "", currentCategory);
    });
  });
}

window.addEventListener('scroll', function () {
  const header = document.querySelector('.hero-bar');
  if (header) {
    if (window.scrollY > 50) header.classList.add('scrolled'); else header.classList.remove('scrolled');
  }
});

/* =====================================================
   GALERIA SNIPER (SEPARAÇÃO TOTAL TOUCH vs MOUSE)
   ===================================================== */
window.montarGaleria = function (produto) {
  const mainImg = document.getElementById('main-product-img');
  const track = document.getElementById('thumbnails-track');

  if (!mainImg || !track) return;

  mainImg.onclick = null;

  let lista = [];
  if (produto.Imagem) lista.push(produto.Imagem);
  if (produto.Imagem2) lista.push(produto.Imagem2);
  if (produto.Imagem3) lista.push(produto.Imagem3);
  if (produto.Imagem4) lista.push(produto.Imagem4);
  if (lista.length === 0) lista = ["placeholder.jpg"];
  const unicaImagem = lista.length === 1;

  mainImg.src = lista[0];
  let indiceAtual = 0;

  track.innerHTML = '';
  lista.forEach((src, i) => {
    let thumb = document.createElement("div");
    thumb.className = `thumb-item ${i === 0 ? 'active' : ''}`;
    thumb.id = `thumb-idx-${i}`;
    thumb.innerHTML = `<img src="${src}">`;
    if (unicaImagem) thumb.style.display = 'none';

    thumb.onclick = (e) => { e.stopPropagation(); irParaFoto(i); };
    track.appendChild(thumb);
  });

  function irParaFoto(i) {
    indiceAtual = i;
    mainImg.src = lista[i];
    document.querySelectorAll('.thumb-item').forEach(el => el.classList.remove('active'));
    let ativo = document.getElementById(`thumb-idx-${i}`);
    if (ativo) {
      ativo.classList.add('active');
      ativo.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }

  function abrirZoom() {
    const modal = document.getElementById("imageModal");
    const modalImg = document.getElementById("imageModalImg");
    if (modal && modalImg) {
      modalImg.src = mainImg.src;
      modal.classList.add("open");
      modal.style.display = "flex";
    }
  }

  let startX = 0;
  let startY = 0;
  let isTouch = false;

  mainImg.addEventListener('touchstart', e => {
    isTouch = true;
    startX = e.changedTouches[0].clientX;
    startY = e.changedTouches[0].clientY;
  }, { passive: false });

  mainImg.addEventListener('touchend', e => {
    let endX = e.changedTouches[0].clientX;
    let endY = e.changedTouches[0].clientY;

    let diffX = endX - startX;
    let diffY = endY - startY;

    if (Math.abs(diffX) > 10 || Math.abs(diffY) > 10) {
      if (Math.abs(diffX) > 50 && Math.abs(diffY) < 40) {
        if (diffX < 0) {
          let prox = indiceAtual + 1;
          if (prox >= lista.length) prox = 0;
          irParaFoto(prox);
        } else {
          let ant = indiceAtual - 1;
          if (ant < 0) ant = lista.length - 1;
          irParaFoto(ant);
        }
      }
      return;
    }

    if (e.cancelable) e.preventDefault();
    abrirZoom();
  });

  mainImg.addEventListener('click', () => {
    if (isTouch) {
      isTouch = false;
      return;
    }
    abrirZoom();
  });
};

// Inicialização
loadPerfumes();
renderizarHistorico();

if (localStorage.getItem("abrirMarcas") === "1") {
  localStorage.removeItem("abrirMarcas");
  openBrandPanel();
  const marcasSection = document.getElementById("marcas") || document.getElementById("produtos");
  if (marcasSection) marcasSection.scrollIntoView({ behavior: "smooth" });
}

function toggleZapMenu() {
  const menu = document.getElementById('zapMenu');
  if (!menu) return;
  menu.style.display = menu.style.display === 'block' ? 'none' : 'block';
}

/* =====================================================
   COMPARTILHAMENTO BLINDADO (ZEIDAN PARFUM)
   ===================================================== */
const btnShare = document.getElementById('btnCompartilhar');

if (btnShare) {
  btnShare.addEventListener('click', async () => {
    const shareData = {
      title: document.title || "Zeidan Parfum",
      text: 'Olha esse perfume que achei na Zeidan:',
      url: window.location.href
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        console.log('Compartilhamento cancelado ou erro:', err);
      }
    } else {
      copiarLinkResiliente(window.location.href);
    }
  });
}

function copiarLinkResiliente(texto) {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(texto)
      .then(() => alert("Link copiado para a área de transferência!"))
      .catch(() => tentarMetodoAntigo(texto));
  } else {
    tentarMetodoAntigo(texto);
  }
}

function tentarMetodoAntigo(texto) {
  const textArea = document.createElement("textarea");
  textArea.value = texto;
  textArea.style.position = "fixed";
  textArea.style.left = "-9999px";
  textArea.style.top = "0";
  document.body.appendChild(textArea);
  textArea.focus();
  textArea.select();

  try {
    const successful = document.execCommand('copy');
    alert(successful ? 'Link copiado!' : 'Não foi possível copiar o link.');
  } catch (err) {
    alert('Opa, não consegui copiar o link. Tente copiar manualmente da barra de endereço.');
  }

  document.body.removeChild(textArea);
}

/* =====================================================
   GAVETA DE FAVORITOS
   ===================================================== */
window.atualizarFavoritosUI = function () {
  const favNomes = JSON.parse(localStorage.getItem('zeidanFavoritos')) || [];
  const badge = document.getElementById('fav-count');
  const container = document.getElementById('fav-items');

  if (badge) {
    badge.innerText = favNomes.length;
    badge.style.display = favNomes.length > 0 ? 'flex' : 'none';
  }

  if (!container) return;

  if (favNomes.length === 0) {
    container.innerHTML = '<div style="text-align:center; padding:40px 20px; color:#888;"><i class="fa-regular fa-heart" style="font-size:40px; margin-bottom:10px; opacity:0.5;"></i><p>Você ainda não favoritou nenhum perfume.</p></div>';
    return;
  }

  let html = "";
  favNomes.forEach(nome => {
    const p = perfumes.find(item => item.Produto === nome);
    const marca = p?.Marca || "Zeidan Parfum";
    const preco = p?.Preco_Venda || "";
    const img = p?.Imagem || "";
    const href = p?.id_slug ? `produto.html?id=${p.id_slug}` : `produto.html?id=${encodeURIComponent(nome)}`;
    const nomeSafe = nome.replace(/'/g, "\\'");
    const marcaSafe = marca.replace(/'/g, "\\'");
    const precoSafe = preco.replace(/'/g, "\\'");

    html += `
      <div class="fav-item">
        ${img ? `<a href="${href}"><img src="${img}" alt="${nome}" class="fav-item-img"></a>` : ""}
        <div class="fav-item-info">
          <div class="fav-item-brand">${marca}</div>
          <a href="${href}" class="fav-item-name">${nome}</a>
          ${preco ? `<div class="fav-item-price">${preco}</div>` : ""}
        </div>
        <div class="fav-item-actions">
          ${preco ? `<button type="button" class="fav-buy-btn" onclick="comprarDosFavoritos('${marcaSafe}', '${nomeSafe}', '${precoSafe}')">Comprar</button>` : ""}
          <button type="button" class="fav-remove-btn" onclick="removerFavoritoDrawer('${nomeSafe}')">Remover</button>
        </div>
      </div>
    `;
  });

  container.innerHTML = html;
};

window.toggleFavoritosDrawer = function () {
  const modal = document.getElementById('fav-modal');
  const widgetZap = document.querySelector('.whatsapp-widget');
  if (!modal) return;

  if (modal.style.display === 'flex') {
    modal.style.display = 'none';
    if (widgetZap) widgetZap.style.display = 'block';
  } else {
    modal.style.display = 'flex';
    if (widgetZap) widgetZap.style.display = 'none';
    window.atualizarFavoritosUI();
  }
};

window.removerFavoritoDrawer = function (nomeProduto) {
  let favs = JSON.parse(localStorage.getItem('zeidanFavoritos')) || [];
  favs = favs.filter(f => f !== nomeProduto);
  localStorage.setItem('zeidanFavoritos', JSON.stringify(favs));
  if (typeof window.zeidanRemoverFavorito === "function") {
    window.zeidanRemoverFavorito(nomeProduto);
  }
  window.atualizarFavoritosUI();

  // Atualiza coração na vitrine se estiver visível
  document.querySelectorAll('.wishlist-btn').forEach(btn => {
    if (btn.dataset.produto === nomeProduto) {
      btn.classList.remove('active');
      const icon = btn.querySelector('i');
      if (icon) { icon.classList.remove('fa-solid'); icon.classList.add('fa-regular'); }
    }
  });
};

window.sincronizarFavoritosConta = async function () {
  if (!window.zeidanUser || typeof window.zeidanListarFavoritos !== "function") return;

  try {
    const remotos = await window.zeidanListarFavoritos();
    const locais = JSON.parse(localStorage.getItem('zeidanFavoritos')) || [];

    // Envia para o Supabase os favoritos que você já tinha marcado no navegador
    const faltandoNoBanco = locais.filter(nome => !remotos.includes(nome));
    for (const nome of faltandoNoBanco) {
      if (typeof window.zeidanSalvarFavorito === "function") {
        await window.zeidanSalvarFavorito(nome);
      }
    }

    // Mantém vitrine, gaveta e conta com a mesma lista
    const unificados = [...new Set([...remotos, ...locais])];
    localStorage.setItem('zeidanFavoritos', JSON.stringify(unificados));

    window.atualizarFavoritosUI();

    document.querySelectorAll('.wishlist-btn').forEach(btn => {
      const nomeProd = btn.dataset.produto;
      if (!nomeProd) return;
      const ativo = unificados.includes(nomeProd);
      btn.classList.toggle('active', ativo);
      const icon = btn.querySelector('i');
      if (icon) {
        icon.classList.toggle('fa-solid', ativo);
        icon.classList.toggle('fa-regular', !ativo);
      }
    });
  } catch (e) {
    console.error("Erro ao sincronizar favoritos:", e);
  }
};

window.addEventListener("zeidan:auth-ready", window.sincronizarFavoritosConta);
if (window.zeidanUser) window.sincronizarFavoritosConta();

window.comprarDosFavoritos = function (marca, produto, preco) {
  window.toggleFavoritosDrawer();
  window.adicionarAoCarrinho(marca, produto, preco);
};

/* =====================================================
   AUTOCOMPLETE DA BUSCA (NOME, MARCA E NOTAS)
   ===================================================== */
function initAutocompleteBusca() {
  const input = document.getElementById("searchInput");
  const box = document.getElementById("searchSuggestions");
  if (!input || !box) return;

  let timerBusca = null;

  function renderSugestoes(termoBruto) {
    const termo = normalizeCat(termoBruto).trim();
    if (termo.length < 2) {
      box.classList.remove("open");
      box.innerHTML = "";
      return;
    }

    const resultados = perfumes
      .filter(p => {
        if (!(p.Preco_Venda || "").trim()) return false;
        const base = normalizeCat(
          `${p.Produto || ""} ${p.Marca || ""} ${p.Familia || ""} ${p.Acordes || ""} ${p.Notas_Topo || ""} ${p.Notas_Coracao || ""} ${p.Notas_Fundo || ""}`
        );
        return base.includes(termo);
      })
      .slice(0, 6);

    if (resultados.length === 0) {
      box.innerHTML = `<div class="search-sug-empty">Nenhum perfume encontrado para "${termoBruto}"</div>`;
      box.classList.add("open");
      return;
    }

    box.innerHTML = resultados.map(p => {
      const href = p.id_slug ? `produto.html?id=${p.id_slug}` : `produto.html?id=${encodeURIComponent(p.Produto)}`;
      return `
        <a href="${href}" class="search-sug-item">
          ${p.Imagem ? `<img src="${p.Imagem}" alt="${p.Produto}" class="search-sug-img">` : ""}
          <div class="search-sug-info">
            <span class="search-sug-name">${p.Produto}</span>
            <span class="search-sug-brand">${p.Marca || ""}</span>
          </div>
          <span class="search-sug-price">${p.Preco_Venda}</span>
        </a>
      `;
    }).join("");

    box.classList.add("open");
  }

  input.addEventListener("input", (e) => {
    renderSugestoes(e.target.value);
    clearTimeout(timerBusca);
    const val = e.target.value.trim();
    if (val.length >= 3) {
      timerBusca = setTimeout(() => window.rastrearEvento("search", { search_term: val }), 900);
    }
  });

  input.addEventListener("focus", (e) => {
    if (e.target.value.trim().length >= 2) renderSugestoes(e.target.value);
  });

  document.addEventListener("click", (e) => {
    if (!input.contains(e.target) && !box.contains(e.target)) {
      box.classList.remove("open");
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") box.classList.remove("open");
  });
}

/* =====================================================
   MENU GAVETA LATERAL (MOBILE)
   ===================================================== */
(function initMobileDrawer() {
  const nav = document.getElementById("mobileNavBar");
  if (!nav) return;

  const headerPai = nav.closest(".z-header") || nav.parentElement;

  let backdrop = document.getElementById("zNavBackdrop");
  if (!backdrop) {
    backdrop = document.createElement("div");
    backdrop.id = "zNavBackdrop";
    backdrop.className = "z-nav-backdrop";
    headerPai.insertBefore(backdrop, nav);
  }

  if (!nav.querySelector(".z-drawer-header")) {
    const header = document.createElement("div");
    header.className = "z-drawer-header";
    header.innerHTML = `
      <span class="z-drawer-title">Menu</span>
      <button type="button" class="z-drawer-close" aria-label="Fechar menu">
        <i class="fa-solid fa-xmark"></i>
      </button>
    `;
    nav.prepend(header);
    header.querySelector(".z-drawer-close").addEventListener("click", () => fecharDrawer());
  }

  function fecharDrawer() {
    nav.classList.remove("mobile-open");
    backdrop.classList.remove("open");
    headerPai.style.zIndex = "";
    document.body.style.overflow = "";
  }

  window.toggleMobileNav = function () {
    const vaiAbrir = !nav.classList.contains("mobile-open");
    nav.classList.toggle("mobile-open", vaiAbrir);
    backdrop.classList.toggle("open", vaiAbrir);
    headerPai.style.zIndex = vaiAbrir ? "9600" : "";
    document.body.style.overflow = vaiAbrir ? "hidden" : "";
  };

  backdrop.addEventListener("click", fecharDrawer);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") fecharDrawer();
  });
})();
