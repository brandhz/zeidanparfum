module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Método não permitido" });
  }

  try {
    const { cep } = req.body || {};
    const cepDestino = String(cep || "").replace(/\D/g, "");

    if (cepDestino.length !== 8) {
      return res.status(400).json({ error: "Informe um CEP válido com 8 dígitos." });
    }

    const CEP_ORIGEM = "32676044";
    const DIAS_EXTRAS = 2; // Prazo do fornecedor + postagem
    const FRETE_GRATIS = true; // Troque para false quando quiser cobrar o valor da transportadora

    const sfResponse = await fetch("https://api.superfrete.com/api/v0/calculator", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.SUPERFRETE_TOKEN}`,
        "User-Agent": "ZeidanParfum/1.0 (contato@zeidanparfum.com.br)",
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      body: JSON.stringify({
        from: { postal_code: CEP_ORIGEM },
        to: { postal_code: cepDestino },
        services: "1,2", // 1 = PAC, 2 = SEDEX
        package: {
          height: 10,
          width: 12,
          length: 16,
          weight: 0.4
        }
      })
    });

    const data = await sfResponse.json();

    if (!sfResponse.ok || !Array.isArray(data)) {
      console.error("Erro SuperFrete:", data);
      return res.status(500).json({ error: "Não foi possível consultar o prazo agora." });
    }

    const opcoes = data
      .filter(item => !item.error && item.delivery_time)
      .map(item => ({
        servico: item.name,
        transportadora: item.company?.name || "Correios",
        prazo_dias: Number(item.delivery_time) + DIAS_EXTRAS,
        valor: FRETE_GRATIS ? 0 : Number(item.price || 0),
        gratis: FRETE_GRATIS
      }))
      .sort((a, b) => a.prazo_dias - b.prazo_dias);

    if (opcoes.length === 0) {
      return res.status(404).json({ error: "Nenhuma modalidade disponível para esse CEP." });
    }

    return res.status(200).json({ opcoes });
  } catch (err) {
    console.error("Erro no servidor de frete:", err);
    return res.status(500).json({ error: "Erro interno ao calcular prazo." });
  }
};