const fs = require("fs");

const CAMPOS = ["Descricao", "Acordes", "Familia", "Notas_Topo", "Notas_Coracao", "Notas_Fundo", "Estilo", "Ocasião", "Intensidade", "Gênero"];

const dados = JSON.parse(fs.readFileSync("data.json", "utf8"));
const preenchidos = JSON.parse(fs.readFileSync("lote-preenchido.json", "utf8"));

// Backup de segurança antes de alterar
fs.writeFileSync("data.backup.json", JSON.stringify(dados, null, 2), "utf8");

let atualizados = 0;

preenchidos.forEach(item => {
  const alvo = dados.find(p =>
    (item.ID && p.ID === item.ID) ||
    (item.Produto && p.Produto === item.Produto)
  );

  if (alvo) {
    CAMPOS.forEach(campo => {
      if (item[campo] !== undefined && String(item[campo]).trim() !== "") {
        alvo[campo] = item[campo];
      }
    });
    atualizados++;
  }
});

fs.writeFileSync("data.json", JSON.stringify(dados, null, 2), "utf8");
console.log(`Sucesso! ${atualizados} perfumes atualizados no data.json (backup salvo em data.backup.json).`);