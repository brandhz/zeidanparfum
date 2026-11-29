const CUPONS = {
  BEMVINDO10: { tipo: "percentual", valor: 10, minimo: 150 },
  ZEIDAN5:    { tipo: "percentual", valor: 5,  minimo: 0 },
  PRIMEIRA20: { tipo: "fixo",       valor: 20, minimo: 200 }
};

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Método não permitido" });

  const codigo = String(req.body?.codigo || "").trim().toUpperCase();
  const subtotal = Number(req.body?.subtotal || 0);
  const regra = CUPONS[codigo];

  if (!regra) {
    return res.status(400).json({ valido: false, error: "Cupom inválido ou expirado." });
  }

  if (subtotal < regra.minimo) {
    return res.status(400).json({
      valido: false,
      error: `Válido para compras acima de R$ ${regra.minimo.toFixed(2).replace(".", ",")}.`
    });
  }

  return res.status(200).json({
    valido: true,
    cupom: { codigo, ...regra }
  });
};