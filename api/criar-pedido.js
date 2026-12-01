const crypto = require("crypto");

const CUPONS = {
  BEMVINDO10: { tipo: "percentual", valor: 10, minimo: 150 },
  ZEIDAN5:    { tipo: "percentual", valor: 5,  minimo: 0 },
  PRIMEIRA20: { tipo: "fixo",       valor: 20, minimo: 200 }
};

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Método não permitido" });
  }

  try {
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const supabaseHeaders = {
      "Content-Type": "application/json",
      "apikey": supabaseKey,
      "Authorization": `Bearer ${supabaseKey}`
    };

    // 1. Exige usuário autenticado no Supabase
    const authHeader = req.headers.authorization || "";
    const accessToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

    if (!accessToken) {
      return res.status(401).json({ error: "Faça login ou crie sua conta para finalizar o pagamento." });
    }

    const userResp = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        "Authorization": `Bearer ${accessToken}`,
        "apikey": supabaseKey
      }
    });

    if (!userResp.ok) {
      return res.status(401).json({ error: "Sessão inválida ou expirada. Faça login novamente." });
    }

    const usuarioLogado = await userResp.json();

    const {
      amount,
      cupom,
      payment_method_id,
      payment_type,
      token,
      installments,
      payer,
      description,
      itens
    } = req.body;

    const subtotal = Number(amount);

    if (!subtotal || subtotal <= 0 || !payment_method_id || !payer?.email) {
      return res.status(400).json({ error: "Dados obrigatórios ausentes" });
    }

    // 2. Validação do cupom + trava de 1 uso por conta
    let descontoCupom = 0;
    const codigoCupom = String(cupom || "").trim().toUpperCase();

    if (codigoCupom) {
      const regra = CUPONS[codigoCupom];
      if (!regra) {
        return res.status(400).json({ error: "Cupom inválido ou expirado." });
      }
      if (subtotal < regra.minimo) {
        return res.status(400).json({
          error: `Cupom válido para compras acima de R$ ${regra.minimo.toFixed(2).replace(".", ",")}.`
        });
      }

      const checkCupomResp = await fetch(
        `${supabaseUrl}/rest/v1/cupons_usados?user_id=eq.${usuarioLogado.id}&codigo_cupom=eq.${encodeURIComponent(codigoCupom)}&select=id`,
        { headers: supabaseHeaders }
      );
      const cuponsEncontrados = await checkCupomResp.json();

      if (Array.isArray(cuponsEncontrados) && cuponsEncontrados.length > 0) {
        return res.status(400).json({ error: "Você já utilizou este cupom em uma compra anterior." });
      }

      if (regra.tipo === "percentual") {
        descontoCupom = subtotal * (regra.valor / 100);
      } else if (regra.tipo === "fixo") {
        descontoCupom = Math.min(subtotal, regra.valor);
      }
    }

    // 3. Desconto de 5% no Pix (não cumulativo: aplica o maior desconto)
    const ehPix = payment_method_id === "pix" || payment_type === "bank_transfer";
    const descontoPix = ehPix ? subtotal * 0.05 : 0;
    const cupomEfetivamenteUsado = codigoCupom && descontoCupom > 0 && descontoCupom >= descontoPix;
    const descontoFinal = Math.max(descontoCupom, descontoPix);

    const valorFinal = Math.max(0.01, subtotal - descontoFinal);
    const valorFormatado = valorFinal.toFixed(2);
    const externalRef = `ZEIDAN-${Date.now()}`;

    const paymentMethodObj = {
      id: payment_method_id,
      type: payment_type || (ehPix ? "bank_transfer" : "credit_card")
    };

    if (token) paymentMethodObj.token = token;
    if (installments) paymentMethodObj.installments = Number(installments);

    const orderBody = {
      type: "online",
      processing_mode: "automatic",
      total_amount: valorFormatado,
      external_reference: externalRef,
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

    // 4. Cria o pedido no Mercado Pago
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

    // 5. Busca o endereço principal do cliente (se houver)
    let enderecoEntrega = null;
    try {
      const endResp = await fetch(
        `${supabaseUrl}/rest/v1/enderecos?user_id=eq.${usuarioLogado.id}&order=principal.desc,created_at.desc&limit=1`,
        { headers: supabaseHeaders }
      );
      const ends = await endResp.json();
      if (Array.isArray(ends) && ends.length > 0) enderecoEntrega = ends[0];
    } catch (e) {}

    // 6. Salva o pedido na tabela public.pedidos
    const payment = data.transactions?.payments?.[0];
    const aprovado = data.status === "processed" || payment?.status === "processed";
    const statusPedido = aprovado
      ? "Pagamento aprovado"
      : (ehPix ? "Aguardando pagamento" : "Em análise");

    const itensPedido = Array.isArray(itens) && itens.length > 0
      ? itens
      : [{ produto: description || "Pedido Zeidan Parfum", preco: `R$ ${valorFormatado.replace(".", ",")}` }];

    const pedidoResp = await fetch(`${supabaseUrl}/rest/v1/pedidos`, {
      method: "POST",
      headers: {
        ...supabaseHeaders,
        "Prefer": "return=representation"
      },
      body: JSON.stringify({
        user_id: usuarioLogado.id,
        external_reference: data.external_reference || externalRef,
        status: statusPedido,
        forma_pagamento: ehPix ? "Pix" : "Cartão",
        cupom: cupomEfetivamenteUsado ? codigoCupom : null,
        subtotal: Number(subtotal.toFixed(2)),
        desconto: Number(descontoFinal.toFixed(2)),
        total: Number(valorFinal.toFixed(2)),
        itens: itensPedido,
        endereco_entrega: enderecoEntrega
      })
    });

    const pedidoSalvoArr = await pedidoResp.json();
    const pedidoSalvo = Array.isArray(pedidoSalvoArr) ? pedidoSalvoArr[0] : null;

    // 7. Registra o cupom usado (trava de 1 uso por conta)
    if (cupomEfetivamenteUsado) {
      await fetch(`${supabaseUrl}/rest/v1/cupons_usados`, {
        method: "POST",
        headers: supabaseHeaders,
        body: JSON.stringify({
          user_id: usuarioLogado.id,
          codigo_cupom: codigoCupom,
          pedido_id: pedidoSalvo?.id || null
        })
      });
    }

    return res.status(200).json({
      ...data,
      pedido_id: pedidoSalvo?.id || null
    });
  } catch (error) {
    return res.status(500).json({
      error: "Erro interno no servidor",
      message: error.message
    });
  }
};