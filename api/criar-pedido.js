const crypto = require("crypto");

module.exports = async function handler(req, res) {
  // Libera requisições vindas do seu site (CORS)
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
    const {
      amount,
      payment_method_id,
      payment_type,
      token,
      installments,
      payer,
      description
    } = req.body;

    if (!amount || !payment_method_id || !payer?.email) {
      return res.status(400).json({ error: "Dados obrigatórios ausentes" });
    }

    const valorFormatado = Number(amount).toFixed(2);

    const paymentMethodObj = {
      id: payment_method_id,
      type: payment_type || (payment_method_id === "pix" ? "bank_transfer" : "credit_card")
    };

    if (token) {
      paymentMethodObj.token = token;
    }

    if (installments) {
      paymentMethodObj.installments = Number(installments);
    }

    const orderBody = {
      type: "online",
      processing_mode: "automatic",
      total_amount: valorFormatado,
      external_reference: `ZEIDAN-${Date.now()}`,
      description: description || "Pedido Zeidan Parfum",
      payer: {
        email: payer.email,
        ...(payer.identification?.number && {
          identification: {
            type: payer.identification.type || "CPF",
            number: String(payer.identification.number).replace(/\D/g, "")
          }
        })
      },
      transactions: {
        payments: [
          {
            amount: valorFormatado,
            payment_method: paymentMethodObj
          }
        ]
      }
    };

    const mpResponse = await fetch("https://api.mercadopago.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.MP_ACCESS_TOKEN}`,
        "X-Idempotency-Key": crypto.randomUUID()
      },
      body: JSON.stringify(orderBody)
    });

    const data = await mpResponse.json();

    if (!mpResponse.ok) {
      return res.status(mpResponse.status).json({
        error: "Erro ao processar pagamento no Mercado Pago",
        details: data
      });
    }

    return res.status(200).json(data);
  } catch (error) {
    return res.status(500).json({
      error: "Erro interno no servidor",
      message: error.message
    });
  }
};