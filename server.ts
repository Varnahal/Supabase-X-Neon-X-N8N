import express from "express";
import path from "path";
import dotenv from "dotenv";
import { neon } from "@neondatabase/serverless";
import { createServer as createViteServer } from "vite";

dotenv.config();

// Temporary memory store for client simulation if no DB is connected
let simulatedOrders: any[] = [
  {
    id: "sim-1",
    customer_name: "Daniel Marcelino",
    phone: "(11) 99999-9999",
    items: JSON.stringify([
      { id: "1", name: "Hambúrguer Gourmet Especial", qty: 2, price: 38.90 },
      { id: "3", name: "Batata Frita Rústica", qty: 1, price: 18.00 }
    ]),
    total_price: 95.80,
    delivery_address: "Av. Paulista, 1000 - Bela Vista, São Paulo - SP",
    delivery_method: "ENTREGA",
    payment_method: "CARTAO_CREDITO",
    status: "PENDENTE",
    observations: "Sem cebola por favor.",
    created_at: new Date(Date.now() - 3600000).toISOString() // 1 hour ago
  },
  {
    id: "sim-2",
    customer_name: "Mariana Silva",
    phone: "(21) 98888-8888",
    items: JSON.stringify([
      { id: "2", name: "Pizza Artesanal Frango c/ Catupiry", qty: 1, price: 54.00 },
      { id: "4", name: "Refrigerante Cola 2L", qty: 1, price: 10.00 }
    ]),
    total_price: 64.00,
    delivery_address: "Rua Visconde de Pirajá, 250 - Ipanema, Rio de Janeiro - RJ",
    delivery_method: "RETIRADA",
    payment_method: "PIX",
    status: "PREPARANDO",
    observations: "Deixar o refrigerante bem gelado.",
    created_at: new Date(Date.now() - 7200000).toISOString() // 2 hours ago
  }
];

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Helper function to resolve Neon URL (prioritizes dynamic connection header/query, then env)
  const getNeonSqlValue = (req: express.Request): any => {
    const headerUrl = req.headers["x-neon-database-url"] as string;
    const queryUrl = req.query.neon_url as string;
    const dbUrl = headerUrl || queryUrl || process.env.NEON_DATABASE_URL;
    if (!dbUrl) return null;
    try {
      return neon(dbUrl.trim());
    } catch (e) {
      console.error("Erro ao inicializar SQL da Neon:", e);
      return null;
    }
  };

  // Setup/Create table in Neon
  app.post("/api/setup-neon", async (req, res) => {
    const sql = getNeonSqlValue(req);
    if (!sql) {
      return res.status(400).json({
        success: false,
        error: "Neon Database URL não fornecida no cabeçalho x-neon-database-url ou nas variáveis .env do servidor."
      });
    }

    try {
      // Create table statement of orders (pedidos)
      await (sql as any)`
        CREATE TABLE IF NOT EXISTS pedidos (
          id SERIAL PRIMARY KEY,
          customer_name VARCHAR(255) NOT NULL,
          phone VARCHAR(50),
          items TEXT NOT NULL,
          total_price DECIMAL(10,2) NOT NULL,
          delivery_address TEXT,
          delivery_method VARCHAR(50) NOT NULL,
          payment_method VARCHAR(50) NOT NULL,
          status VARCHAR(50) DEFAULT 'PENDENTE',
          observations TEXT,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
      `;

      return res.json({
        success: true,
        message: "Tabela 'pedidos' criada com sucesso ou já existente no Neon!"
      });
    } catch (err: any) {
      console.error("Erro ao configurar tabela Neon:", err);
      return res.status(500).json({
        success: false,
        error: err.message || "Erro desconhecido ao executar criação de tabela no Neon."
      });
    }
  });

  // Get orders from Neon
  app.get("/api/orders-neon", async (req, res) => {
    const sql = getNeonSqlValue(req);
    const useSimulated = req.query.simulated === "true";

    if (!sql || useSimulated) {
      return res.json({
        success: true,
        source: "simulated",
        orders: simulatedOrders
      });
    }

    try {
      const orders = await (sql as any)`SELECT id, customer_name, phone, items, CAST(total_price AS DOUBLE PRECISION) as total_price, delivery_address, delivery_method, payment_method, status, observations, created_at FROM pedidos ORDER BY created_at DESC`;
      return res.json({
        success: true,
        source: "neon",
        orders
      });
    } catch (err: any) {
      console.error("Erro ao buscar dados do Neon:", err);
      return res.status(500).json({
        success: false,
        error: err.message || "Erro ao consultar banco de dados Neon.",
        fallbackToSimulated: true,
        orders: simulatedOrders
      });
    }
  });

  // Insert order directly to Neon (optional testing helper if backend writes are needed)
  app.post("/api/orders-neon", async (req, res) => {
    const sql = getNeonSqlValue(req);
    const { customer_name, phone, items, total_price, delivery_address, delivery_method, payment_method, status, observations } = req.body;

    if (!customer_name || !items || total_price === undefined) {
      return res.status(400).json({ success: false, error: "Dados inválidos: Nome do cliente, itens e preço total são obrigatórios." });
    }

    if (!sql) {
      // Save locally if simulated
      const newOrder = {
        id: "sim-" + Math.random().toString(36).substr(2, 9),
        customer_name,
        phone: phone || "",
        items: typeof items === "string" ? items : JSON.stringify(items),
        total_price: parseFloat(total_price),
        delivery_address: delivery_address || "",
        delivery_method: delivery_method || "ENTREGA",
        payment_method: payment_method || "DINHEIRO",
        status: status || "PENDENTE",
        observations: observations || "",
        created_at: new Date().toISOString()
      };
      simulatedOrders.unshift(newOrder);

      return res.json({
        success: true,
        source: "simulated",
        order: newOrder
      });
    }

    try {
      const itemsStr = typeof items === "string" ? items : JSON.stringify(items);
      const valTotal = parseFloat(total_price);
      
      const result = await (sql as any)`
        INSERT INTO pedidos (customer_name, phone, items, total_price, delivery_address, delivery_method, payment_method, status, observations, created_at)
        VALUES (${customer_name}, ${phone || ""}, ${itemsStr}, ${valTotal}, ${delivery_address || ""}, ${delivery_method || "ENTREGA"}, ${payment_method || "DINHEIRO"}, ${status || "PENDENTE"}, ${observations || ""}, CURRENT_TIMESTAMP)
        RETURNING id, customer_name, phone, items, CAST(total_price AS DOUBLE PRECISION) as total_price, delivery_address, delivery_method, payment_method, status, observations, created_at
      `;

      return res.json({
        success: true,
        source: "neon",
        order: result[0]
      });
    } catch (err: any) {
      console.error("Erro ao inserir no Neon:", err);
      return res.status(500).json({ success: false, error: err.message || "Falha ao gravar pedido no banco Neon." });
    }
  });

  // Update order status in Neon
  app.patch("/api/orders-neon/:id/status", async (req, res) => {
    const sql = getNeonSqlValue(req);
    const { id } = req.params;
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({ success: false, error: "Status não fornecido." });
    }

    if (id.startsWith("sim-")) {
      const order = simulatedOrders.find(o => o.id === id);
      if (order) {
        order.status = status;
        return res.json({ success: true, source: "simulated", order });
      }
      return res.status(404).json({ success: false, error: "Pedido simulado não encontrado." });
    }

    if (!sql) {
      return res.status(400).json({ success: false, error: "URL do banco de dados Neon não configurada para atualizar status real." });
    }

    try {
      const result = await (sql as any)`
        UPDATE pedidos SET status = ${status} WHERE id = ${parseInt(id)} RETURNING id, customer_name, phone, items, CAST(total_price AS DOUBLE PRECISION) as total_price, delivery_address, delivery_method, payment_method, status, observations, created_at
      `;
      if (result.length === 0) {
        return res.status(404).json({ success: false, error: "Pedido não encontrado no Neon." });
      }
      return res.json({ success: true, source: "neon", order: result[0] });
    } catch (err: any) {
      console.error("Erro ao atualizar status no Neon:", err);
      return res.status(500).json({ success: false, error: err.message || "Erro ao atualizar status." });
    }
  });

  // Clear simulated orders
  app.post("/api/clear-simulated", (req, res) => {
    simulatedOrders = [];
    res.json({ success: true, message: "Pedidos simulados limpos!" });
  });

  // Vite development vs production asset handling
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Servidor rodando na porta ${PORT}`);
  });
}

startServer();
