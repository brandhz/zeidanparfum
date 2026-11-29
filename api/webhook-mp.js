module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).json({ status: "Webhook ativo" });
  }

  try {
    const body = req.body || {};
    const query = req.query || {};

    const tipo = String(body.type || query.type || body.topic || query.topic || "").toLowerCase();
    const action = String(body.action || "").toLowerCase();
    const resourceId = body.data?.id || query["data.id"] || query.id;

    if (!resourceId) {
      return res.status(200).json({ ok: true });
    }

    const ehOrder = tipo === "order" || action.startsWith("order.") || String(resourceId).startsWith("ORD");
    const ehPayment = tipo === "payment" || action.startsWith("payment.");

    let aprovado = false;
    let pedido = "";
    let valor = "";
    let metodo = "";
    let descricao = "";
    let cliente = "";

    if (ehOrder) {
      const resp = await fetch(`https://api.mercadopago.com/v1/orders/${resourceId}`, {
        headers: {
          "Authorization": `Bearer ${process.env.MP_ACCESS_TOKEN}`
        }
      });
      const order = await resp.json();

      if (!resp.ok) {
        console.error("Erro ao consultar order:", order);
        return res.status(200).json({ ok: true });
      }

      const payment = order.transactions?.payments?.[0];
      if (order.status === "processed" || payment?.status === "processed") {
        aprovado = true;
        pedido = order.external_reference || order.id;
        valor = Number(order.total_amount || payment?.amount || 0).toLocaleString("pt-BR", {
          style: "currency",
          currency: "BRL"
        });
        metodo = (payment?.payment_method?.id || payment?.payment_method?.type || "Não informado").toUpperCase();
        descricao = order.description || "Perfume Zeidan Parfum";
        cliente = order.payer?.email || "Não informado";
      }
    } else if (ehPayment) {
      const resp = await fetch(`https://api.mercadopago.com/v1/payments/${resourceId}`, {
        headers: {
          "Authorization": `Bearer ${process.env.MP_ACCESS_TOKEN}`
        }
      });
      const payment = await resp.json();

      if (!resp.ok) {
        console.error("Erro ao consultar payment:", payment);
        return res.status(200).json({ ok: true });
      }

      if (payment.status === "approved") {
        aprovado = true;
        pedido = payment.external_reference || payment.id;
        valor = Number(payment.transaction_amount || 0).toLocaleString("pt-BR", {
          style: "currency",
          currency: "BRL"
        });
        metodo = (payment.payment_method_id || "Não informado").toUpperCase();
        descricao = payment.description || "Perfume Zeidan Parfum";
        cliente = payment.payer?.email || "Não informado";
      }
    }

    if (aprovado) {
      const topico = process.env.NTFY_TOPIC;
      const mensagem = [
        `Pedido: ${pedido}`,
        `Valor: ${valor}`,
        `Pagamento: ${metodo}`,
        `Itens: ${descricao}`,
        `Cliente: ${cliente}`
      ].join("\n");

      const ntfyResp = await fetch(`https://ntfy.sh/${topico}`, {
        method: "POST",
        headers: {
          "Title": "Nova Venda Aprovada - Zeidan Parfum",
          "Priority": "high",
          "Tags": "moneybag"
        },
        body: mensagem
      });

      if (!ntfyResp.ok) {
        console.error("Erro ao enviar notificacao ntfy:", await ntfyResp.text());
      }
    }

    return res.status(200).json({ received: true });
  } catch (err) {
    console.error("Erro no webhook MP:", err);
    return res.status(200).json({ received: true });
  }
};