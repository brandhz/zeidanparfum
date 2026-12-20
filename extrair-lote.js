const fs = require("fs");

const CAMPOS = ["Descricao", "Acordes", "Familia", "Notas_Topo", "Notas_Coracao", "Notas_Fundo", "Estilo", "Ocasião", "Intensidade", "Gênero"];

const TAMANHO_LOTE = 45;

const dados = JSON.parse(fs.readFileSync("data.json", "utf8"));

const pendentes = dados.filter(p =>
  CAMPOS.some(campo => !String(p[campo] || "").trim())
);

const lote = pendentes.slice(0, TAMANHO_LOTE).map(p => ({
  ID: p.ID,
  Marca: p.Marca,
  Produto: p.Produto,
  Acordes: p.Acordes || "",
  Familia: p.Familia || "",
  Notas_Topo: p.Notas_Topo || "",
  Notas_Coracao: p.Notas_Coracao || "",
  Notas_Fundo: p.Notas_Fundo || "",
  "Ocasião": p["Ocasião"] || "",
  "Gênero": p["Gênero"] || "",
  "Descricao": p["Descricao"] || "",
  Estilo: p.Estilo || "",
  Intensidade: p.Intensidade || "",

}));

fs.writeFileSync("lote-atual.json", JSON.stringify(lote, null, 2), "utf8");
console.log(`Total pendentes: ${pendentes.length}`);
console.log(`Gerado lote-atual.json com ${lote.length} perfumes.`);