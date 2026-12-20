// anatomia.js — Seção "Anatomia do Perfume" (Home e Guia)
(function () {
  // Ajuste aqui se o link da sua página de produto usar outro parâmetro (ex: ?produto=)
  const montarLinkProduto = (p) => `produto.html?id=${encodeURIComponent(p.id_slug || p.ID || "")}`;
  // Curadoria das 14 marcas.
  // Para escolher os 4 perfumes fixos e a foto recortada (PNG/WebP sem fundo), preencha assim:
  // perfumes: [ { id: "123", imagem: "img/anatomia/nome-do-frasco.webp" } ]
  // Se deixar "perfumes: []", puxa automaticamente até 4 perfumes da marca no data.json.
  const ANATOMIA_CURADORIA = [
    { nome: "Lattafa",            aliases: ["LATTAFA"],                                 perfumes: [{id: "994", imagem: "anatomia/THE KINGDOM.webp"},{id: "2479", imagem: "anatomia/AFEEF.webp"},{id: "666",imagem: "anatomia/FAKHAR BLACK.webp"},{id: "1038", imagem: "anatomia/YARA.webp"},{}] },
    { nome: "Armaf",              aliases: ["ARMAF"],                                   perfumes: [{id: "345", imagem: "anatomia/CDN intense Man.webp"},{id: "413", imagem: "anatomia/CDN WOMAN.avif"},{id: "3384", imagem: "anatomia/ODYSSEY MANDARIN SKY.webp"}] },
    { nome: "French Avenue",      aliases: ["FRENCH AVENUE"],                           perfumes: [{id: "7344", imagem: "anatomia/VULCAN FEU.webp"}, {id: "3247", imagem: "anatomia/LIQUID BRUN.webp"},{id: "3087", imagem: "anatomia/SPECTRE GHOST.webp"}] },
    { nome: "Al Wataniah",        aliases: ["AL WATANIAH"],                             perfumes: [{id: "307", imagem: "anatomia/SABAH AL WARD.png"},{id: "291", imagem: "anatomia/ATTAR AL WESAL.webp"}] },
    { nome: "Maison Asrar",       aliases: ["MAISON ASRAR"],                            perfumes: [] },
    { nome: "Bidaya",             aliases: ["BIDAYA"],                                  perfumes: [] },
    { nome: "Creed",              aliases: ["CREED"],                                   perfumes: [] },
    { nome: "Sospiro",            aliases: ["SOSPIRO"],                                 perfumes: [] },
    { nome: "Xerjoff",            aliases: ["XERJOFF"],                                 perfumes: [] },
    { nome: "Carolina Herrera",   aliases: ["CAROLINA HERRERA", "CH"],                  perfumes: [] },
    { nome: "Jean Paul Gaultier", aliases: ["JEAN PAUL GAULTIER", "JPG"],               perfumes: [] },
    { nome: "YSL",                aliases: ["YSL", "YVES SAINT LAURENT"],               perfumes: [] },
    { nome: "Parfums de Marly",   aliases: ["PARFUMS DE MARLY", "PDM"],                 perfumes: [] },
    { nome: "Dolce&Gabbana",      aliases: ["DOLCE&GABBANA", "DOLCE & GABBANA", "D&G"], perfumes: [] }
  ];

  const CAMADAS = [
    { key: "Notas_Topo",    titulo: "Saída",   tempo: "Primeiros 15 minutos", desc: "A primeira impressão da fragrância assim que toca a pele." },
    { key: "Notas_Coracao", titulo: "Coração", tempo: "De 2 a 4 horas",       desc: "A personalidade central do perfume após a abertura." },
    { key: "Notas_Fundo",   titulo: "Fundo",   tempo: "Rastro final",         desc: "As notas que fixam por horas e assinam o rastro." }
  ];

  const DURACAO_TROCA_MS = 5500;
  let catalogoCache = null;

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function norm(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase()
      .trim();
  }

  function quebrarNotas(texto) {
    return String(texto || "")
      .split(",")
      .map((n) => n.trim())
      .filter(Boolean);
  }

  const trimCache = new Map();

  function recortarTransparencia(url) {
    if (!url) return Promise.resolve("");
    if (trimCache.has(url)) return Promise.resolve(trimCache.get(url));

    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const w = img.naturalWidth;
          const h = img.naturalHeight;
          if (!w || !h) return resolve(url);

          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          const ctx = c.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(img, 0, 0);

          const { data } = ctx.getImageData(0, 0, w, h);
          let minX = w, minY = h, maxX = -1, maxY = -1;

          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              if (data[(y * w + x) * 4 + 3] > 15) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
              }
            }
          }

          if (maxX < minX || maxY < minY) return resolve(url);

          const cw = maxX - minX + 1;
          const ch = maxY - minY + 1;
          const out = document.createElement("canvas");
          out.width = cw;
          out.height = ch;
          out.getContext("2d").drawImage(c, minX, minY, cw, ch, 0, 0, cw, ch);

          const recortada = out.toDataURL("image/png");
          trimCache.set(url, recortada);
          resolve(recortada);
        } catch {
          resolve(url);
        }
      };
      img.onerror = () => resolve(url);
      img.src = url;
    });
  }

  function montarDescCamada(key, notas, fallback) {
    if (!notas.length) return fallback;
    const lista = notas.length === 1
      ? notas[0]
      : `${notas.slice(0, -1).join(", ")} e ${notas[notas.length - 1]}`;
    if (key === "Notas_Topo") return `Abre com ${lista}.`;
    if (key === "Notas_Coracao") return `No coração, revela ${lista}.`;
    return `Finaliza com rastro de ${lista}.`;
  }

  function injetarEstilo() {
    if (document.getElementById("zeidan-anatomia-style")) return;
    const style = document.createElement("style");
    style.id = "zeidan-anatomia-style";
    style.textContent = `
      .za-section, .za-section * { box-sizing: border-box; }
      .za-section {
        position: relative;
        overflow: hidden;
        background: radial-gradient(circle at 24% 55%, #0a2558 0%, #041739 58%, #020d22 100%);
        color: #f3f6fb;
        border-radius: 18px;
        padding: 36px 28px 32px;
        margin: 28px 0 20px;
        font-family: 'Inter', system-ui, -apple-system, sans-serif;
        border: 1px solid rgba(212, 180, 117, 0.18);
      }
      .za-in-grid {
        grid-column: 1 / -1;
        width: 100%;
      }
      .za-header {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 16px;
        margin-bottom: 20px;
      }
      .za-kicker {
        font-size: 11px;
        letter-spacing: 0.16em;
        text-transform: uppercase;
        color: #d4b475;
        font-weight: 600;
        margin: 0 0 4px;
      }
      .za-title {
        margin: 0;
        font-size: clamp(22px, 2.6vw, 30px);
        font-weight: 700;
        color: #ffffff;
        letter-spacing: -0.02em;
      }

      /* Barra de marcas */
      .za-brands {
        display: flex;
        gap: 6px;
        overflow-x: auto;
        border-bottom: 1px solid rgba(212, 180, 117, 0.16);
        padding-bottom: 2px;
        scrollbar-width: none;
        -webkit-overflow-scrolling: touch;
      }
      .za-brands::-webkit-scrollbar { display: none; }
      .za-brand-btn {
        position: relative;
        flex: 0 0 auto;
        background: none;
        border: none;
        color: rgba(243, 246, 251, 0.62);
        font-family: inherit;
        font-size: 13px;
        font-weight: 600;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        padding: 12px 14px;
        cursor: pointer;
        white-space: nowrap;
        transition: color 0.2s;
      }
      .za-brand-btn:hover { color: #ffffff; }
      .za-brand-btn[aria-pressed="true"] { color: #f0d7a2; }
      .za-brand-btn[aria-pressed="true"]::after {
        content: "";
        position: absolute;
        left: 10px;
        right: 10px;
        bottom: -2px;
        height: 2px;
        background: #d4b475;
      }

      /* Pílulas de perfumes (até 4 por marca) */
      .za-perfumes {
        display: flex;
        gap: 10px;
        overflow-x: auto;
        margin-top: 16px;
        padding-bottom: 4px;
        scrollbar-width: none;
      }
      .za-perfumes::-webkit-scrollbar { display: none; }
      .za-perfume-pill {
        flex: 0 0 auto;
        min-width: 190px;
        max-width: 260px;
        display: flex;
        align-items: center;
        gap: 11px;
        padding: 7px 16px 7px 10px;
        border-radius: 999px;
        border: 1px solid rgba(212, 180, 117, 0.2);
        background: rgba(255, 255, 255, 0.03);
        color: #f3f6fb;
        text-align: left;
        cursor: pointer;
        font-family: inherit;
        transition: border-color 0.25s, background 0.25s;
      }
      .za-perfume-pill:hover { border-color: rgba(212, 180, 117, 0.5); }
      .za-perfume-pill[aria-pressed="true"] {
        border-color: rgba(212, 180, 117, 0.85);
        background: rgba(212, 180, 117, 0.12);
      }
      .za-pill-thumb {
        width: 34px;
        height: 40px;
        border-radius: 8px;
        object-fit: contain;
        background: rgba(255, 255, 255, 0.06);
        padding: 2px;
        flex-shrink: 0;
      }
      .za-pill-info { min-width: 0; }
      .za-pill-name {
        display: block;
        font-size: 13px;
        font-weight: 600;
        color: #ffffff;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .za-perfume-pill[aria-pressed="true"] .za-pill-name { color: #f5dfb0; }
      .za-pill-sub {
        display: block;
        font-size: 11.5px;
        color: rgba(210, 222, 242, 0.72);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        margin-top: 2px;
      }

      /* Palco principal */
      .za-stage {
        margin-top: 26px;
        display: grid;
        grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
        align-items: center;
        gap: 36px;
      }
      .za-plate {
        position: relative;
        height: 390px;
      }
      .za-halo {
        position: absolute;
        top: 50%;
        left: 30%;
        width: min(440px, 108%);
        aspect-ratio: 1;
        transform: translate(-50%, -50%);
        border-radius: 50%;
        pointer-events: none;
        mask-image: radial-gradient(closest-side, #000 54%, transparent 100%);
        -webkit-mask-image: radial-gradient(closest-side, #000 54%, transparent 100%);
      }
      .za-halo-mist {
        position: absolute;
        inset: 0;
        border-radius: 50%;
        background:
          radial-gradient(circle at 42% 38%, rgba(212, 180, 117, 0.28) 0%, transparent 52%),
          radial-gradient(circle at 64% 62%, rgba(45, 104, 204, 0.34) 0%, transparent 56%),
          conic-gradient(from 0deg, transparent 0deg, rgba(212, 180, 117, 0.16) 75deg, transparent 170deg, rgba(160, 196, 255, 0.14) 260deg, transparent 360deg);
        filter: blur(18px);
        animation: zaHaloMist 24s linear infinite;
      }
      .za-halo-svg {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        display: block;
      }
      .za-halo-cw {
        animation: zaHaloSpin 68s linear infinite;
      }
      .za-halo-ccw {
        animation: zaHaloSpin 48s linear infinite reverse;
      }
      .za-section.is-paused .za-halo-mist,
      .za-section.is-paused .za-halo-cw,
      .za-section.is-paused .za-halo-ccw {
        animation-play-state: paused;
      }
      @keyframes zaHaloSpin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
      @keyframes zaHaloMist {
        0%   { transform: rotate(0deg) scale(1); opacity: 0.78; }
        50%  { transform: rotate(180deg) scale(1.08); opacity: 1; }
        100% { transform: rotate(360deg) scale(1); opacity: 0.78; }
      }
      .za-arch {
        position: absolute;
        left: 30%;
        bottom: 6%;
        width: min(230px, 50%);
        height: 90%;
        transform: translateX(-50%);
        border-radius: 999px 999px 10px 10px;
        border: 1px solid rgba(212, 180, 117, 0.28);
        background: linear-gradient(180deg, rgba(212, 180, 117, 0.08) 0%, rgba(4, 23, 57, 0.55) 100%);
        pointer-events: none;
      }
      .za-arch::after {
        content: "";
        position: absolute;
        inset: 6px;
        border-radius: 999px 999px 6px 6px;
        border: 1px solid rgba(212, 180, 117, 0.14);
      }
      .za-base-line {
        position: absolute;
        left: 30%;
        bottom: 11%;
        width: min(185px, 42%);
        height: 1px;
        transform: translateX(-50%);
        background: linear-gradient(90deg, transparent, rgba(212, 180, 117, 0.55), transparent);
        pointer-events: none;
      }

      /* Frasco (recortado com reflexo OU fallback do catálogo) */
      .za-bottle-wrap {
        position: absolute;
        left: 30%;
        bottom: 11.5%;
        height: 78%;
        width: min(200px, 44%);
        transform: translateX(-50%);
        display: flex;
        align-items: flex-end;
        justify-content: center;
        pointer-events: none;
      }
      .za-bottle-float {
        position: relative;
        width: 100%;
        height: 100%;
        display: flex;
        align-items: flex-end;
        justify-content: center;
        animation: zaFloat 5s ease-in-out infinite;
      }
      .za-section.is-paused .za-bottle-float { animation-play-state: paused; }
      .za-bottle-img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        object-position: bottom center;
        display: block;
        transition: opacity 0.2s;
        filter: drop-shadow(0 14px 24px rgba(0, 0, 0, 0.45));
      }
      .za-bottle-img.is-catalog {
        width: auto;
        height: auto;
        max-width: 100%;
        max-height: 78%;
        background: #ffffff;
        padding: 10px;
        border-radius: 14px;
        box-shadow: 0 14px 32px rgba(0, 0, 0, 0.4);
      }
      .za-reflection {
        position: absolute;
        top: calc(100% + 1px);
        left: 0;
        width: 100%;
        height: 100%;
        transform: scaleY(-1);
        object-fit: contain;
        object-position: bottom center;
        opacity: 0.22;
        mask-image: linear-gradient(to top, rgba(0, 0, 0, 0.85) 0%, transparent 38%);
        -webkit-mask-image: linear-gradient(to top, rgba(0, 0, 0, 0.85) 0%, transparent 38%);
        pointer-events: none;
      }
      @keyframes zaFloat {
        0%, 100% { transform: translateY(0); }
        50% { transform: translateY(-6px); }
      }

      /* Linhas SVG e pontos */
      .za-svg {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        overflow: visible;
      }
      .za-line {
        fill: none;
        stroke: rgba(212, 180, 117, 0.25);
        stroke-width: 1.2;
        transition: stroke 0.35s, stroke-width 0.35s;
      }
      .za-line[data-on="true"] {
        stroke: #e5c478;
        stroke-width: 1.8;
      }
      .za-dot {
        position: absolute;
        width: 8px;
        height: 8px;
        border-radius: 50%;
        transform: translate(-50%, -50%);
        background: rgba(212, 180, 117, 0.45);
        border: 1.5px solid #041739;
        transition: background 0.35s, box-shadow 0.35s, transform 0.35s;
        pointer-events: none;
      }
      .za-dot[data-on="true"] {
        background: #f5dfb0;
        transform: translate(-50%, -50%) scale(1.25);
        box-shadow: 0 0 0 5px rgba(212, 180, 117, 0.22);
      }

      /* Labels das 3 camadas ao lado do frasco */
      .za-callouts {
        position: absolute;
        inset: 0 0 0 58%;
      }
      .za-callout {
        position: absolute;
        left: 0;
        right: 0;
        transform: translateY(-50%);
      }
      .za-callout-btn {
        background: none;
        border: none;
        padding: 4px 6px;
        text-align: left;
        cursor: pointer;
        font-family: inherit;
      }
      .za-callout-title {
        display: block;
        font-size: 20px;
        font-weight: 600;
        color: rgba(243, 246, 251, 0.55);
        transition: color 0.3s;
        line-height: 1.15;
      }
      .za-callout-btn[aria-pressed="true"] .za-callout-title {
        color: #f5dfb0;
      }
      .za-callout-time {
        display: block;
        font-size: 12px;
        color: rgba(210, 222, 242, 0.68);
        margin-top: 2px;
      }

      /* Botão pausar/tocar */
      .za-toggle {
        position: absolute;
        left: 0;
        bottom: 4px;
        z-index: 4;
        width: 34px;
        height: 34px;
        border-radius: 50%;
        border: 1px solid rgba(212, 180, 117, 0.3);
        background: rgba(4, 23, 57, 0.72);
        color: rgba(243, 246, 251, 0.85);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: border-color 0.2s, background 0.2s;
      }
      .za-toggle:hover {
        border-color: rgba(212, 180, 117, 0.7);
        background: rgba(255, 255, 255, 0.08);
      }

      /* Coluna direita (detalhes simplificados e elegantes) */
      .za-details {
        border-left: 1px solid rgba(212, 180, 117, 0.16);
        padding-left: 32px;
      }
      .za-accords {
        font-size: 12.5px;
        color: #d4b475;
        font-weight: 500;
        margin: 0 0 6px;
      }
      .za-detail-heading {
        margin: 0;
        font-size: clamp(22px, 2.4vw, 28px);
        font-weight: 600;
        color: #f5dfb0;
        line-height: 1.2;
      }
      .za-detail-desc {
        margin: 8px 0 18px;
        font-size: 14px;
        line-height: 1.55;
        color: rgba(243, 246, 251, 0.78);
      }
      .za-notes-list {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        list-style: none;
        padding: 0;
        margin: 0 0 22px;
      }
      .za-note-chip {
        padding: 6px 13px;
        border-radius: 999px;
        border: 1px solid rgba(212, 180, 117, 0.38);
        background: rgba(212, 180, 117, 0.08);
        color: #ffffff;
        font-size: 12.5px;
        font-weight: 500;
      }
      .za-meta-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 14px;
        padding-top: 18px;
        border-top: 1px solid rgba(212, 180, 117, 0.16);
        flex-wrap: wrap;
      }
      .za-meta-info {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .za-meta-label {
        font-size: 11px;
        text-transform: uppercase;
        letter-spacing: 0.1em;
        color: rgba(210, 222, 242, 0.65);
      }
      .za-meta-value {
        font-size: 15px;
        font-weight: 700;
        color: #ffffff;
      }
      .za-cta {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 11px 22px;
        border-radius: 999px;
        background: #d4b475;
        color: #041739;
        font-size: 13px;
        font-weight: 700;
        text-decoration: none;
        transition: background 0.2s, transform 0.2s;
      }
      .za-cta:hover {
        background: #e8cc92;
        transform: translateY(-1px);
      }

      /* Barra de tempo na base */
      .za-progress-track {
        margin-top: 24px;
        height: 2px;
        background: rgba(255, 255, 255, 0.1);
        border-radius: 2px;
        overflow: hidden;
      }
      .za-progress-bar {
        height: 100%;
        width: 100%;
        background: #d4b475;
        transform-origin: left;
        transform: scaleX(0);
      }

      @media (max-width: 900px) {
        .za-section {
          padding: 24px 16px 22px;
          border-radius: 14px;
          margin: 18px 0 12px;
        }
        .za-stage {
          grid-template-columns: 1fr;
          gap: 18px;
          margin-top: 18px;
        }
        .za-plate {
          height: 320px;
        }
        .za-callout-title { font-size: 17px; }
        .za-callout-time { font-size: 11px; }
        .za-details {
          border-left: none;
          border-top: 1px solid rgba(212, 180, 117, 0.16);
          padding-left: 0;
          padding-top: 18px;
        }
        .za-cta {
          width: 100%;
          justify-content: center;
        }
      }
    `;
    document.head.appendChild(style);
  }

  async function carregarCatalogo() {
    if (catalogoCache) return catalogoCache;
    const resp = await fetch("data.json");
    catalogoCache = await resp.json();
    return catalogoCache;
  }

  function resolverMarcasComPerfumes(catalogo) {
    return ANATOMIA_CURADORIA.map((marca) => {
      let lista = [];

      if (marca.perfumes && marca.perfumes.length > 0) {
        lista = marca.perfumes
          .slice(0, 4)
          .map((item) => {
            const cfg = (typeof item === "object" && item !== null) ? item : { id: item };
            const idAlvo = String(cfg.id ?? "").trim();
            if (!idAlvo) return null;
            const prod = catalogo.find((p) => p.ID !== undefined && p.ID !== null && String(p.ID).trim() === idAlvo);
            if (!prod) return null;
            return {
              produto: prod,
              imagemRecortada: cfg.imagem || "",
              nomeCustom: cfg.nome || "",
              subtituloCustom: cfg.subtitulo || "",
              descCustom: {
                Notas_Topo: cfg.saida || "",
                Notas_Coracao: cfg.coracao || "",
                Notas_Fundo: cfg.fundo || ""
              }
            };
          })
          .filter(Boolean);
      } else {
        const aliasesNorm = marca.aliases.map(norm);
        const daMarca = catalogo.filter((p) => {
          const m = norm(p.Marca);
          return aliasesNorm.some((a) => m === a || m.includes(a));
        });
        // Prioriza perfumes que já têm notas cadastradas
        const ordenados = daMarca.sort((a, b) => {
          const temA = a.Notas_Topo && a.Notas_Fundo ? 1 : 0;
          const temB = b.Notas_Topo && b.Notas_Fundo ? 1 : 0;
          return temB - temA;
        });
        lista = ordenados.slice(0, 4).map((p) => ({ produto: p, imagemRecortada: "" }));
      }

      return { nome: marca.nome, perfumes: lista };
    }).filter((m) => m.perfumes.length > 0);
  }


  function montarComponente(container, marcas) {
    if (!marcas.length) return;
    container.dataset.zaMontado = "1";

    let idxMarca = 0;
    let idxPerfume = 0;
    let idxCamada = 0;
    let pausado = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let visivel = true;
    let inicioPasso = performance.now();
    let rafId = null;
    let reqImgId = 0;

    const ICON_PAUSE = `<svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor"><rect x="2" y="1.5" width="2.6" height="9" rx="0.8"/><rect x="7.4" y="1.5" width="2.6" height="9" rx="0.8"/></svg>`;
    const ICON_PLAY  = `<svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor"><path d="M3 1.8l7.5 4.2L3 10.2z"/></svg>`;

    container.innerHTML = `
      <div class="za-header">
        <div>
          <p class="za-kicker">Curadoria Olfativa</p>
          <h2 class="za-title">Anatomia do Perfume</h2>
        </div>
      </div>
      <div class="za-brands" role="group" aria-label="Escolha uma marca"></div>
      <div class="za-perfumes" role="group" aria-label="Escolha um perfume"></div>
      <div class="za-stage">
        <div class="za-plate">
          <div class="za-halo" aria-hidden="true">
            <div class="za-halo-mist"></div>
            <svg class="za-halo-svg za-halo-cw" viewBox="0 0 400 400" fill="none">
              <circle cx="200" cy="200" r="168" stroke="rgba(212,180,117,0.16)" stroke-width="20" stroke-dasharray="1 13" />
              <circle cx="200" cy="200" r="152" stroke="rgba(212,180,117,0.3)" stroke-width="0.9" />
              <circle cx="200" cy="200" r="136" stroke="rgba(212,180,117,0.22)" stroke-width="24" stroke-dasharray="1 9" />
              <circle cx="352" cy="200" r="2.6" fill="#f5dfb0" opacity="0.85" />
            </svg>
            <svg class="za-halo-svg za-halo-ccw" viewBox="0 0 400 400" fill="none">
              <circle cx="200" cy="200" r="118" stroke="rgba(212,180,117,0.26)" stroke-width="0.8" stroke-dasharray="3 5" />
              <circle cx="200" cy="200" r="98" stroke="rgba(212,180,117,0.18)" stroke-width="0.8" />
              <circle cx="200" cy="82" r="2.2" fill="#e5c478" opacity="0.8" />
            </svg>
          </div>
          <div class="za-arch" aria-hidden="true"></div>
          <div class="za-base-line" aria-hidden="true"></div>
          <div class="za-bottle-wrap">
            <div class="za-bottle-float">
              <img class="za-bottle-img" alt="" decoding="async">
              <img class="za-reflection" alt="" aria-hidden="true" decoding="async">
            </div>
          </div>
          <svg class="za-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path class="za-line" data-idx="0" d="M 30 24 H 48 L 53 16 H 57" vector-effect="non-scaling-stroke"></path>
            <path class="za-line" data-idx="1" d="M 30 52 H 48 L 53 46 H 57" vector-effect="non-scaling-stroke"></path>
            <path class="za-line" data-idx="2" d="M 30 78 H 48 L 53 74 H 57" vector-effect="non-scaling-stroke"></path>
          </svg>
          <span class="za-dot" data-idx="0" style="left:30%;top:24%;" aria-hidden="true"></span>
          <span class="za-dot" data-idx="1" style="left:30%;top:52%;" aria-hidden="true"></span>
          <span class="za-dot" data-idx="2" style="left:30%;top:78%;" aria-hidden="true"></span>
          <div class="za-callouts" role="group" aria-label="Camadas do perfume">
            ${CAMADAS.map((c, i) => `
              <div class="za-callout" style="top:${[16, 46, 74][i]}%;">
                <button type="button" class="za-callout-btn" data-camada="${i}" aria-pressed="${i === 0}">
                  <span class="za-callout-title">${c.titulo}</span>
                  <span class="za-callout-time">${c.tempo}</span>
                </button>
              </div>
            `).join("")}
          </div>
          <button type="button" class="za-toggle" aria-label="Pausar rotação" title="Pausar">${pausado ? ICON_PLAY : ICON_PAUSE}</button>
        </div>
        <div class="za-details">
          <p class="za-accords"></p>
          <h3 class="za-detail-heading"></h3>
          <p class="za-detail-desc"></p>
          <ul class="za-notes-list"></ul>
          <div class="za-meta-row">
            <div class="za-meta-info">
              <span class="za-meta-label">Família Olfativa</span>
              <span class="za-meta-value za-familia"></span>
            </div>
            <a class="za-cta" href="#">Ver perfume →</a>
          </div>
        </div>
      </div>
      <div class="za-progress-track" aria-hidden="true">
        <div class="za-progress-bar"></div>
      </div>
    `;

    const elBrands   = container.querySelector(".za-brands");
    const elPerfumes = container.querySelector(".za-perfumes");
    const elBottle   = container.querySelector(".za-bottle-img");
    const elReflect  = container.querySelector(".za-reflection");
    const elAccords  = container.querySelector(".za-accords");
    const elHeading  = container.querySelector(".za-detail-heading");
    const elDesc     = container.querySelector(".za-detail-desc");
    const elNotes    = container.querySelector(".za-notes-list");
    const elFamilia  = container.querySelector(".za-familia");
    const elCta      = container.querySelector(".za-cta");
    const elToggle   = container.querySelector(".za-toggle");
    const elBar      = container.querySelector(".za-progress-bar");

    if (pausado) container.classList.add("is-paused");

    function renderMarcas() {
      elBrands.innerHTML = marcas
        .map((m, i) => `
          <button type="button" class="za-brand-btn" data-marca="${i}" aria-pressed="${i === idxMarca}">
            ${esc(m.nome)}
          </button>
        `)
        .join("");
    }

    function renderPerfumes() {
      const lista = marcas[idxMarca].perfumes;
      elPerfumes.innerHTML = lista
        .map((item, i) => {
          const p = item.produto;
          const img = item.imagemRecortada || p.Imagem || "";
          const nome = item.nomeCustom || p.Produto;
          const sub = item.subtituloCustom || p.Acordes || p.Familia || p.Marca || "";
          return `
            <button type="button" class="za-perfume-pill" data-perfume="${i}" aria-pressed="${i === idxPerfume}">
              <img class="za-pill-thumb" src="${esc(img)}" alt="" loading="lazy">
              <span class="za-pill-info">
                <span class="za-pill-name">${esc(nome)}</span>
                <span class="za-pill-sub">${esc(sub)}</span>
              </span>
            </button>
          `;
        })
        .join("");
    }

    function renderPalco() {
      const atual = marcas[idxMarca].perfumes[idxPerfume];
      const p = atual.produto;
      const camada = CAMADAS[idxCamada];
      const usaRecortada = Boolean(atual.imagemRecortada);
      const src = atual.imagemRecortada || p.Imagem || "";
      const notas = quebrarNotas(p[camada.key]);

      elBottle.alt = atual.nomeCustom || p.Produto || "";
      elBottle.classList.toggle("is-catalog", !usaRecortada);

      const meuReq = ++reqImgId;
      if (usaRecortada) {
        if (trimCache.has(src)) {
          const finalSrc = trimCache.get(src);
          elBottle.src = finalSrc;
          elBottle.style.opacity = "1";
          elReflect.src = finalSrc;
          elReflect.style.display = "block";
        } else {
          elBottle.style.opacity = "0";
          elReflect.style.display = "none";
          recortarTransparencia(src).then((finalSrc) => {
            if (meuReq !== reqImgId) return;
            elBottle.src = finalSrc;
            elBottle.style.opacity = "1";
            elReflect.src = finalSrc;
            elReflect.style.display = "block";
          });
        }
      } else {
        elBottle.src = src;
        elBottle.style.opacity = "1";
        elReflect.style.display = "none";
      }

      container.querySelectorAll(".za-line, .za-dot").forEach((el) => {
        el.setAttribute("data-on", String(Number(el.dataset.idx) === idxCamada));
      });
      container.querySelectorAll(".za-callout-btn").forEach((btn) => {
        btn.setAttribute("aria-pressed", String(Number(btn.dataset.camada) === idxCamada));
      });

      elAccords.textContent = atual.subtituloCustom || p.Acordes || p.Marca || "";
      elHeading.textContent = `${camada.titulo} · ${camada.tempo}`;
      elDesc.textContent = atual.descCustom?.[camada.key] || montarDescCamada(camada.key, notas, p.Descricao || camada.desc);

      elNotes.innerHTML = notas.length
        ? notas.map((n) => `<li class="za-note-chip">${esc(n)}</li>`).join("")
        : `<li class="za-note-chip">Notas em atualização</li>`;

      elFamilia.textContent = p.Familia || p.Categoria || "Perfumaria";
      elCta.href = montarLinkProduto(p);
    }

    function reiniciarTimer() {
      inicioPasso = performance.now();
      elBar.style.transform = "scaleX(0)";
    }

    function tick(agora) {
      if (pausado || !visivel) {
        rafId = null;
        return;
      }
      const progresso = Math.min(1, (agora - inicioPasso) / DURACAO_TROCA_MS);
      elBar.style.transform = `scaleX(${progresso})`;
      if (progresso >= 1) {
        idxCamada = (idxCamada + 1) % CAMADAS.length;
        renderPalco();
        inicioPasso = agora;
      }
      rafId = requestAnimationFrame(tick);
    }

    function iniciarLoop() {
      if (!rafId && !pausado && visivel) {
        inicioPasso = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    }

    elBrands.addEventListener("click", (e) => {
      const btn = e.target.closest(".za-brand-btn");
      if (!btn) return;
      idxMarca = Number(btn.dataset.marca);
      idxPerfume = 0;
      idxCamada = 0;
      renderMarcas();
      renderPerfumes();
      renderPalco();
      reiniciarTimer();
    });

    elPerfumes.addEventListener("click", (e) => {
      const btn = e.target.closest(".za-perfume-pill");
      if (!btn) return;
      idxPerfume = Number(btn.dataset.perfume);
      idxCamada = 0;
      renderPerfumes();
      renderPalco();
      reiniciarTimer();
    });

    container.querySelector(".za-callouts").addEventListener("click", (e) => {
      const btn = e.target.closest(".za-callout-btn");
      if (!btn) return;
      idxCamada = Number(btn.dataset.camada);
      renderPalco();
      reiniciarTimer();
    });

    elToggle.addEventListener("click", () => {
      pausado = !pausado;
      container.classList.toggle("is-paused", pausado);
      elToggle.innerHTML = pausado ? ICON_PLAY : ICON_PAUSE;
      elToggle.title = pausado ? "Retomar" : "Pausar";
      if (!pausado) iniciarLoop();
    });

    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        visivel = entries[0].isIntersecting;
        if (visivel) iniciarLoop();
      }, { threshold: 0.05 }).observe(container);
    }

    renderMarcas();
    renderPerfumes();
    renderPalco();
    iniciarLoop();
  }

  function acharDivisorBodySplash(grid) {
    const divisores = grid.querySelectorAll(".vitrine-divider");
    for (const div of divisores) {
      if (norm(div.textContent).includes("BODY SPLASH")) return div;
    }
    return null;
  }

  async function inicializar() {
    injetarEstilo();
    const catalogo = await carregarCatalogo();
    const marcas = resolverMarcasComPerfumes(catalogo);
    if (!marcas.length) return;

    // Caso 1: guia.html (ou qualquer página com <div id="zeidan-anatomia"></div>)
    const alvoFixo = document.getElementById("zeidan-anatomia");
    if (alvoFixo) {
      alvoFixo.classList.add("za-section");
      montarComponente(alvoFixo, marcas);
      return;
    }

    // Caso 2: Home (injeta dentro do #perfumeGrid antes do vitrine-divider de BODY SPLASH)
    const grid = document.getElementById("perfumeGrid");
    if (!grid) return;

    let secaoHome = null;

    function posicionarNaHome() {
      const divisorBS = acharDivisorBodySplash(grid);
      if (!divisorBS) {
        if (secaoHome) secaoHome.style.display = "none";
        return;
      }

      if (!secaoHome) {
        secaoHome = document.createElement("section");
        secaoHome.id = "zeidan-anatomia-home";
        secaoHome.className = "za-section za-in-grid";
        montarComponente(secaoHome, marcas);
      }

      // Acompanha a visibilidade do divisor (some se o cliente filtrar/buscar)
      const oculto = getComputedStyle(divisorBS).display === "none";
      secaoHome.style.display = oculto ? "none" : "";

      if (divisorBS.previousElementSibling !== secaoHome) {
        grid.insertBefore(secaoHome, divisorBS);
      }
    }

    posicionarNaHome();

    const observer = new MutationObserver(() => posicionarNaHome());
    observer.observe(grid, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class"] });
  }

 if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", inicializar);
  } else {
    inicializar();
  }
})();