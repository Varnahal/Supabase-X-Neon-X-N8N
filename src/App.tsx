import React, { useState, useEffect } from "react";
import { 
  Database, 
  Key, 
  ShoppingBag, 
  Plus, 
  Minus, 
  Trash2, 
  Check, 
  AlertCircle, 
  Clock, 
  Sliders, 
  Search, 
  Copy, 
  Terminal, 
  MapPin, 
  X, 
  User, 
  Phone, 
  CreditCard, 
  Truck, 
  RotateCw, 
  FileText, 
  Play, 
  ArrowRight,
  TrendingUp,
  LayoutDashboard,
  CheckCircle2,
  Info
} from "lucide-react";
import { Order, OrderItem, SupabaseConfig, NeonConfig } from "./types";
import { MENU_ITEMS, MenuItem } from "./data";

export default function App() {
  // Configs retrieved from localStorage or fallback defaults
  const [supabaseConfig, setSupabaseConfig] = useState<SupabaseConfig>(() => {
    const savedUrl = localStorage.getItem("PT_SUPABASE_URL") || "";
    const savedKey = localStorage.getItem("PT_SUPABASE_ANON_KEY") || "";
    return { url: savedUrl, anonKey: savedKey };
  });

  const [neonConfig, setNeonConfig] = useState<NeonConfig>(() => {
    const savedUrl = localStorage.getItem("PT_NEON_DATABASE_URL") || "";
    return { databaseUrl: savedUrl };
  });

  // Client Side UI States
  const [cart, setCart] = useState<{ [id: string]: number }>({});
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [deliveryMethod, setDeliveryMethod] = useState<'ENTREGA' | 'RETIRADA'>('ENTREGA');
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<'PIX' | 'CARTAO_CREDITO' | 'DINHEIRO'>('PIX');
  const [observations, setObservations] = useState("");
  const [clientTab, setClientTab] = useState<'menu' | 'config'>('menu');
  
  // Submit feedback states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [lastSubmittedId, setLastSubmittedId] = useState<string | number>("");
  const [sentToRealSupabase, setSentToRealSupabase] = useState(false);

  // Admin Side States
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [dbSource, setDbSource] = useState<'neon' | 'simulated'>('simulated');
  const [isLoadingAdmin, setIsLoadingAdmin] = useState(false);
  const [adminSearch, setAdminSearch] = useState("");
  const [adminFilter, setAdminFilter] = useState<'TODOS' | 'PENDENTE' | 'PREPARANDO' | 'ENTREGUE' | 'CANCELADO'>('TODOS');
  const [neonTestStatus, setNeonTestStatus] = useState<'idle' | 'testing' | 'success' | 'err'>('idle');
  const [neonSetupMsg, setNeonSetupMsg] = useState("");

  // UI config toggle
  const [tempSupaUrl, setTempSupaUrl] = useState(supabaseConfig.url);
  const [tempSupaKey, setTempSupaKey] = useState(supabaseConfig.anonKey);
  const [tempNeonUrl, setTempNeonUrl] = useState(neonConfig.databaseUrl);
  const [copiedStates, setCopiedStates] = useState<{ [key: string]: boolean }>({});

  // Mobile layout state (toggle for screen narrowness)
  const [activePane, setActivePane] = useState<'client' | 'admin'>('client');

  // Trigger sound / brief pulse representation
  const [justSubmitted, setJustSubmitted] = useState(false);

  // Fetch orders on load or when Neon config changes
  useEffect(() => {
    fetchAdminOrders();
  }, [neonConfig]);

  // Sync temp input variables if storage configs change
  useEffect(() => {
    setTempSupaUrl(supabaseConfig.url);
    setTempSupaKey(supabaseConfig.anonKey);
  }, [supabaseConfig]);

  useEffect(() => {
    setTempNeonUrl(neonConfig.databaseUrl);
  }, [neonConfig]);

  // Get human status labels
  const getStatusLabelAndColor = (status: Order['status']) => {
    switch (status) {
      case "PENDENTE":
        return { label: "Pendente", bg: "bg-amber-500/10 text-amber-500 border-amber-500/20", dot: "bg-amber-500" };
      case "PREPARANDO":
        return { label: "Em Preparo", bg: "bg-indigo-500/10 text-indigo-500 border-indigo-500/20", dot: "bg-indigo-500" };
      case "ENTREGUE":
        return { label: "Entregue", bg: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20", dot: "bg-emerald-500" };
      case "CANCELADO":
        return { label: "Cancelado", bg: "bg-slate-500/10 text-slate-400 border-slate-500/20", dot: "bg-slate-400" };
      default:
        return { label: "Pendente", bg: "bg-amber-500/10 text-amber-500 border-amber-500/20", dot: "bg-amber-500" };
    }
  };

  // Safe JSON Parsing helper
  const parseItems = (itemsStr: string | OrderItem[]): OrderItem[] => {
    if (Array.isArray(itemsStr)) return itemsStr;
    try {
      return JSON.parse(itemsStr);
    } catch (e) {
      console.error("Erro parseando itens do pedido:", e);
      return [];
    }
  };

  // Save changes to localStorage
  const handleSaveConfigs = () => {
    const supaUrlTrim = tempSupaUrl.trim();
    const supaKeyTrim = tempSupaKey.trim();
    const neonUrlTrim = tempNeonUrl.trim();

    localStorage.setItem("PT_SUPABASE_URL", supaUrlTrim);
    localStorage.setItem("PT_SUPABASE_ANON_KEY", supaKeyTrim);
    localStorage.setItem("PT_NEON_DATABASE_URL", neonUrlTrim);

    setSupabaseConfig({ url: supaUrlTrim, anonKey: supaKeyTrim });
    setNeonConfig({ databaseUrl: neonUrlTrim });

    alert("Configurações gravadas com sucesso!");
  };

  const handleCopyText = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedStates(prev => ({ ...prev, [key]: true }));
    setTimeout(() => {
      setCopiedStates(prev => ({ ...prev, [key]: false }));
    }, 2000);
  };

  // Fetch orders list using neon (or server simulated fallback)
  const fetchAdminOrders = async () => {
    setIsLoadingAdmin(true);
    try {
      const headers: Record<string, string> = {};
      if (neonConfig.databaseUrl) {
        headers["x-neon-database-url"] = neonConfig.databaseUrl;
      }
      const res = await fetch("/api/orders-neon", { headers });
      const data = await res.json();
      if (data.success) {
        setAdminOrders(data.orders || []);
        setDbSource(data.source);
      } else {
        console.error("Server API returned error:", data.error);
        setDbSource("simulated");
      }
    } catch (error) {
      console.error("Failed to fetch from administrative endpoints:", error);
      setDbSource("simulated");
    } finally {
      setIsLoadingAdmin(false);
    }
  };

  // Auto setup standard neon table structure
  const handleSetupNeon = async () => {
    if (!neonConfig.databaseUrl) {
      alert("Defina uma URL válida de Banco Neon primeiro!");
      return;
    }
    setNeonTestStatus('testing');
    setNeonSetupMsg("");
    try {
      const res = await fetch("/api/setup-neon", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-neon-database-url": neonConfig.databaseUrl
        }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setNeonTestStatus('success');
        setNeonSetupMsg("A tabela 'pedidos' foi criada/confirmada!");
        fetchAdminOrders();
      } else {
        setNeonTestStatus('err');
        setNeonSetupMsg(data.error || "Erro de validação ao criar tabelas.");
      }
    } catch (err: any) {
      setNeonTestStatus('err');
      setNeonSetupMsg(err.message || "Erro de comunicação ao criar tabelas no Neon.");
    }
  };

  // Update real status of an order on Neon server
  const handleUpdateStatus = async (orderId: string | number, newStatus: Order['status']) => {
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (neonConfig.databaseUrl) {
        headers["x-neon-database-url"] = neonConfig.databaseUrl;
      }
      
      const res = await fetch(`/api/orders-neon/${orderId}/status`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({ status: newStatus })
      });
      const data = await res.json();
      if (data.success) {
        // Optimistically update or refetch
        setAdminOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: newStatus } : o));
      } else {
        alert("Não foi possível atualizar o status no servidor: " + data.error);
      }
    } catch (err) {
      console.error(err);
      alert("Falha de rede ao tentar mudar status.");
    }
  };

  // Clear demo orders in RAM
  const handleClearSimulated = async () => {
    if (confirm("Tem certeza que deseja limpar os pedidos demonstrativos da sala de visualização?")) {
      try {
        await fetch("/api/clear-simulated", { method: "POST" });
        fetchAdminOrders();
      } catch (err) {
        console.error(err);
      }
    }
  };

  // Cart operations
  const handleAddToCart = (id: string) => {
    setCart(prev => ({ ...prev, [id]: (prev[id] || 0) + 1 }));
  };

  const handleRemoveFromCart = (id: string) => {
    setCart(prev => {
      const copy = { ...prev };
      if (copy[id] <= 1) {
        delete copy[id];
      } else {
        copy[id] -= 1;
      }
      return copy;
    });
  };

  const handleClearCart = () => {
    setCart({});
  };

  // Calculate cart metrics
  const getCartItemsList = (): { id: string; name: string; qty: number; price: number }[] => {
    return Object.entries(cart).map(([id, qty]) => {
      const item = MENU_ITEMS.find(m => m.id === id);
      return {
        id,
        name: item?.name || "Item desconhecido",
        qty: Number(qty) || 0,
        price: Number(item?.price) || 0
      };
    }).filter(i => i.qty > 0);
  };

  const cartTotalSum = getCartItemsList().reduce((sum, item) => sum + (item.price * item.qty), 0);

  // Submit order on Client Side (Writes to SUPABASE if exists, otherwise writes mockup or fallback)
  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const items = getCartItemsList();
    if (items.length === 0) {
      setSubmitError("Seu carrinho de compras está vazio! Escolha algum item acima.");
      return;
    }
    if (!clientName.trim()) {
      setSubmitError("Informe o nome do cliente.");
      return;
    }

    setIsSubmitting(true);
    setSubmitError("");
    setSubmitSuccess(false);

    const orderData = {
      customer_name: clientName.trim(),
      phone: clientPhone.trim(),
      items: JSON.stringify(items),
      total_price: cartTotalSum,
      delivery_address: deliveryMethod === 'ENTREGA' ? deliveryAddress.trim() : 'Retirada no Balcão',
      delivery_method: deliveryMethod,
      payment_method: paymentMethod,
      status: 'PENDENTE' as const,
      observations: observations.trim()
    };

    let writtenToRealSupabase = false;
    let fallbackId: string | number = "sim-" + Math.floor(Math.random() * 1000000);

    try {
      // 1. Try real Supabase insertion if config parameters are valid
      if (supabaseConfig.url && supabaseConfig.anonKey) {
        try {
          const { createClient } = await import("@supabase/supabase-js");
          const supaClient = createClient(supabaseConfig.url, supabaseConfig.anonKey);
          
          const { data, error } = await supaClient
            .from("pedidos")
            .insert([orderData])
            .select();

          if (error) {
            console.error("Supabase insert direct error:", error);
            throw new Error(`Erro retornado pelo Supabase: ${error.message} (Código ${error.code})`);
          }

          if (data && data.length > 0) {
            fallbackId = data[0].id;
            writtenToRealSupabase = true;
          }
        } catch (supaErr: any) {
          console.error("Failed writing dynamically over Supabase runtime client:", supaErr);
          // Highlight fallback
          throw new Error(`Falha ao salvar no Supabase físico. Detalhes: ${supaErr.message}`);
        }
      } else {
        // If no credentials, we explain to the user and simulate locally
        console.log("No Supabase configuration. Processing local mock trigger.");
      }

      // 2. Also, let's POST to our Node.js server so the right-side (Neon View / Admin panel)
      // receives the order list instantaneously, fulfilling client workflow!
      const neonHeaders: Record<string, string> = { "Content-Type": "application/json" };
      if (neonConfig.databaseUrl) {
        neonHeaders["x-neon-database-url"] = neonConfig.databaseUrl;
      }

      const backendResponse = await fetch("/api/orders-neon", {
        method: "POST",
        headers: neonHeaders,
        body: JSON.stringify(orderData)
      });
      const backendData = await backendResponse.json();

      if (backendResponse.ok && backendData.success) {
        // Successfully passed to Neon (or simulated server side)
        fetchAdminOrders();
      }

      // Trigger success confirmation on UI client side
      setSentToRealSupabase(writtenToRealSupabase);
      setLastSubmittedId(fallbackId);
      setSubmitSuccess(true);
      setCart({});
      setClientName("");
      setClientPhone("");
      setObservations("");
      setDeliveryAddress("");
      
      // Pulse animation trigger
      setJustSubmitted(true);
      setTimeout(() => setJustSubmitted(false), 3000);

    } catch (err: any) {
      console.error("Preflight submit handler failed:", err);
      setSubmitError(err.message || "Algo deu errado ao registrar o pedido no banco configurado.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Generate 3 sample mock orders specifically for Neon Postgres directly
  const handleInsertNeonMockData = async () => {
    const mockOrderList = [
      {
        customer_name: "Daniel Marcelino",
        phone: "(11) 98765-4321",
        items: [
          { id: "1", name: "Hambúrguer Gourmet Especial", qty: 1, price: 38.90 },
          { id: "5", name: "Suco Natural de Laranja 500ml", qty: 2, price: 8.50 }
        ],
        total_price: 55.90,
        delivery_address: "Avenida Juscelino Kubitschek, 2041 - Itaim Bibi, São Paulo",
        delivery_method: "ENTREGA",
        payment_method: "PIX",
        status: "PENDENTE",
        observations: "Mandar canudo biodegradável."
      },
      {
        customer_name: "Gabriela Mendes",
        phone: "(41) 99888-7711",
        items: [
          { id: "2", name: "Pizza Artesanal Frango c/ Catupiry", qty: 1, price: 54.00 },
          { id: "6", name: "Brownie de Chocolate com Sorvete", qty: 1, price: 24.00 }
        ],
        total_price: 78.00,
        delivery_address: "Rua Comendador Araújo, 45 - Centro, Curitiba - PR",
        delivery_method: "RETIRADA",
        payment_method: "CARTAO_CREDITO",
        status: "PREPARANDO",
        observations: "Trocar o sorvete de creme por sorvete de chocolate se possível."
      },
      {
        customer_name: "Roberto Faria de Souza",
        phone: "(31) 97123-4567",
        items: [
          { id: "3", name: "Batata Frita Rústica", qty: 2, price: 18.00 },
          { id: "4", name: "Refrigerante Cola 2L", qty: 1, price: 10.00 }
        ],
        total_price: 46.00,
        delivery_address: "Av. do Contorno, 8000 - Lourdes, Belo Horizonte - MG",
        delivery_method: "ENTREGA",
        payment_method: "DINHEIRO",
        status: "ENTREGUE",
        observations: "Levar troco para R$ 100."
      }
    ];

    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (neonConfig.databaseUrl) {
        headers["x-neon-database-url"] = neonConfig.databaseUrl;
      }

      for (const order of mockOrderList) {
        await fetch("/api/orders-neon", {
          method: "POST",
          headers,
          body: JSON.stringify(order)
        });
      }
      fetchAdminOrders();
      alert("3 Pedidos demonstrativos inseridos!");
    } catch (err) {
      console.error(err);
      alert("Falha ao injetar pedidos de demonstração.");
    }
  };

  // Client Side SQL snippet
  const supabaseSQLCode = `create table public.pedidos (
  id bigint generated by default as identity primary key,
  customer_name text not null,
  phone text,
  items text not null,
  total_price numeric not null,
  delivery_address text,
  delivery_method text not null,
  payment_method text not null,
  status text default 'PENDENTE',
  observations text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Liberar RLS pública (pressione Run no editor do Supabase)
alter table public.pedidos enable row level security;
create policy "Qualquer pessoa insere" on public.pedidos for insert with check (true);
create policy "Qualquer pessoa lê" on public.pedidos for select using (true);
create policy "Qualquer pessoa atualiza" on public.pedidos for update using (true);`;

  // Neon table setup snippet
  const neonSQLCode = `CREATE TABLE IF NOT EXISTS pedidos (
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
);`;

  // Filters admin list
  const filteredOrders = adminOrders.filter(o => {
    const matchSearch = o.customer_name.toLowerCase().includes(adminSearch.toLowerCase()) ||
                        (o.phone && o.phone.includes(adminSearch)) ||
                        String(o.id).includes(adminSearch);
    const matchFilter = adminFilter === 'TODOS' || o.status === adminFilter;
    return matchSearch && matchFilter;
  });

  // Calculate sum metric properties for statistics
  const totalRevenue = adminOrders
    .filter(o => o.status !== 'CANCELADO')
    .reduce((sum, o) => sum + Number(o.total_price), 0);

  const pendingCount = adminOrders.filter(o => o.status === 'PENDENTE' || o.status === 'PREPARANDO').length;
  const completedCount = adminOrders.filter(o => o.status === 'ENTREGUE').length;

  return (
    <div id="main-app-container" className="min-h-screen bg-[#0f172a] text-slate-200 font-sans flex flex-col selection:bg-emerald-500 selection:text-slate-950">
      
      {/* GLOBAL HEADER BAR with Geometric Theme */}
      <header id="app-nav-header" className="bg-[#1e293b]/90 backdrop-blur-md border-b border-slate-800 sticky top-0 z-40 px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#3ecf8e] rounded flex items-center justify-center font-bold text-[#141414] text-xl shadow-lg shadow-emerald-500/10">
              ⚡
            </div>
            <div>
              <h1 id="app-title" className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
                Gestor Dual <span className="text-[#3ecf8e] font-light">Supabase + Neon</span>
              </h1>
              <p className="text-xs text-slate-400">Banco de Pedidos do Cliente vs Controle Operacional de Administração</p>
            </div>
          </div>

          {/* Tab Selector for Mobile responsivity (Switches side panels) */}
          <div className="flex items-center gap-2 bg-slate-900/80 p-1 border border-slate-800 rounded-lg">
            <button
              id="pane-trigger-client"
              onClick={() => setActivePane('client')}
              className={`px-4 py-1.5 rounded text-xs font-bold tracking-wider uppercase transition-all duration-150 flex items-center gap-1.5 cursor-pointer ${
                activePane === 'client' 
                  ? "bg-[#3ecf8e] text-slate-950 shadow-md" 
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              1. Registrar Pedidos (Supabase)
            </button>
            <button
              id="pane-trigger-admin"
              onClick={() => setActivePane('admin')}
              className={`px-4 py-1.5 rounded text-xs font-bold tracking-wider uppercase transition-all duration-150 flex items-center gap-1.5 cursor-pointer ${
                activePane === 'admin' 
                  ? "bg-[#6366f1] text-white shadow-md" 
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              2. Painel Admin (Neon)
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-3 text-xs text-slate-400">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Supabase Ativo
            </span>
            <span className="text-slate-600">|</span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-indigo-500"></span> Neon Integrado
            </span>
          </div>
        </div>
      </header>

      {/* DUAL WORKSPACE PANEL GRID (Split screen Desktop, single panels toggled on mobile) */}
      <main id="app-workspace-grid" className="flex-1 max-w-7xl w-full mx-auto grid grid-cols-1 lg:grid-cols-2">
        
        {/* LEFT WORKSPACE: CLIENT SUPABASE SYSTEM */}
        <section 
          id="client-supabase-section" 
          className={`bg-[#1c1c1c] border-r border-slate-800 flex flex-col justify-between transition-all duration-300 ${
            activePane === 'client' ? 'block' : 'hidden lg:flex'
          }`}
        >
          {/* Head Panel */}
          <div className="p-8 md:p-12 space-y-8">
            <div className="flex items-center justify-between border-b border-slate-800 pb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-[#3ecf8e]/10 border border-[#3ecf8e]/30 rounded-lg flex items-center justify-center">
                  <Database className="w-5 h-5 text-[#3ecf8e]" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white tracking-wide">Portal do Cliente</h2>
                  <p className="text-xs text-slate-400 font-sans">Cadastrando pedidos diretamente no Supabase</p>
                </div>
              </div>

              {/* Internal toggle between Order and Database connection config */}
              <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-lg p-0.5 z-10">
                <button
                  id="tab-btn-client-menu"
                  onClick={() => setClientTab('menu')}
                  className={`px-3 py-1 text-xs rounded transition-all cursor-pointer ${
                    clientTab === 'menu' ? "bg-slate-800 text-white font-medium" : "text-slate-400 hover:text-white"
                  }`}
                >
                  Fazer Pedido
                </button>
                <button
                  id="tab-btn-client-config"
                  onClick={() => setClientTab('config')}
                  className={`px-3 py-1 text-xs rounded transition-all cursor-pointer ${
                    clientTab === 'config' ? "bg-slate-800 text-white font-medium text-emerald-400" : "text-slate-400 hover:text-white"
                  }`}
                >
                  Banco Supabase
                </button>
              </div>
            </div>

            {/* ERROR AND SUCCESS FEEDBACK CHANNELS */}
            {submitSuccess && (
              <div id="submit-success-card" className="bg-emerald-950/40 border border-emerald-800 text-emerald-300 p-6 rounded-xl space-y-4 animate-fade-in">
                <div className="flex items-start gap-3">
                  <div className="p-2 bg-emerald-500 text-slate-950 rounded-full mt-0.5">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-white">Pedido Registrado com Sucesso!</h3>
                    <p className="text-xs text-emerald-400 mt-1 leading-relaxed">
                      O formulário empacotou suas seleções com segurança e despachou seu pedido. 
                    </p>
                    <div className="mt-3 py-2 px-3 bg-slate-950/80 rounded-lg border border-slate-800 flex items-center justify-between text-[11px] font-mono text-slate-300">
                      <span>ID DO PEDIDO:</span>
                      <span className="text-emerald-400 font-bold">{lastSubmittedId}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-emerald-800/40 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                  <span className="text-[11px] text-slate-400">
                    Destino: <strong className="text-emerald-400">{sentToRealSupabase ? "Supabase Físico (Sua conta)" : "Armazenamento Interno (Sem Chave)"}</strong>
                  </span>
                  <button
                    id="btn-dismiss-success"
                    onClick={() => setSubmitSuccess(false)}
                    className="w-full sm:w-auto px-4 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-slate-950 rounded font-bold cursor-pointer transition-colors"
                  >
                    Fazer Outro Pedido
                  </button>
                </div>
              </div>
            )}

            {submitError && (
              <div id="submit-error-card" className="bg-rose-950/40 border border-rose-900 text-rose-300 p-4 rounded-xl flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <span className="font-bold text-white text-sm">Problema ao Registrar</span>
                  <p className="leading-relaxed">{submitError}</p>
                </div>
              </div>
            )}

            {/* TAB: SHOPPING MENU FORM */}
            {clientTab === 'menu' && !submitSuccess && (
              <div id="client-order-form-container" className="space-y-8">
                
                {/* Product Catalog list selection with geometric cards */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-widest text-[#3ecf8e]">Cardápio Digital</span>
                    <span className="text-xs text-slate-400">Clique para adicionar</span>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {MENU_ITEMS.map((item) => {
                      const itemInCartCount = cart[item.id] || 0;
                      return (
                        <div 
                          key={item.id}
                          className={`bg-slate-900 border transition-all duration-200 p-4 rounded-xl flex flex-col justify-between text-left ${
                            itemInCartCount > 0 
                              ? "border-[#3ecf8e]/50 ring-1 ring-[#3ecf8e]/20" 
                              : "border-slate-800 hover:border-slate-700 hover:bg-slate-900/50"
                          }`}
                        >
                          <div>
                            <div className="flex justify-between items-start gap-2">
                              <h4 className="font-bold text-sm text-white leading-snug">{item.name}</h4>
                              <span className="font-mono text-xs text-[#3ecf8e] font-semibold">
                                R$ {item.price.toFixed(2)}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 mt-1 lines-clamp-2 leading-relaxed">
                              {item.description}
                            </p>
                          </div>

                          <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-800/50">
                            <span className="text-[10px] uppercase font-bold tracking-tight bg-slate-800 py-0.5 px-2 rounded-full text-slate-400">
                              {item.category}
                            </span>

                            {itemInCartCount > 0 ? (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveFromCart(item.id)}
                                  className="w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-300 hover:text-white font-mono"
                                >
                                  -
                                </button>
                                <span className="text-xs font-bold text-white font-mono px-1 w-4 text-center">
                                  {itemInCartCount}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleAddToCart(item.id)}
                                  className="w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-[#3ecf8e] font-mono"
                                >
                                  +
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleAddToCart(item.id)}
                                className="px-3 py-1 bg-slate-800 hover:bg-[#3ecf8e] hover:text-slate-950 rounded text-xs font-semibold text-[#3ecf8e] cursor-pointer transition-colors"
                              >
                                Adicionar
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Shopping Basket Overview */}
                {getCartItemsList().length > 0 && (
                  <div className="bg-[#121214] border border-slate-800/80 rounded-2xl p-5 space-y-4 animate-fade-in">
                    <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                      <div className="flex items-center gap-2">
                        <ShoppingBag className="w-4 h-4 text-[#3ecf8e]" />
                        <span className="text-xs font-bold uppercase tracking-widest text-slate-200">Seu Pedido</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleClearCart}
                        className="text-[10px] text-slate-500 hover:text-rose-400 underline cursor-pointer"
                      >
                        Limpar Itens
                      </button>
                    </div>

                    <div className="divide-y divide-slate-800/50 max-h-48 overflow-y-auto pr-1">
                      {getCartItemsList().map((item) => (
                        <div key={item.id} className="py-2.5 flex justify-between text-xs items-center">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] bg-slate-800 text-slate-300 font-bold px-1.5 py-0.5 rounded">
                              {item.qty}x
                            </span>
                            <span className="text-slate-300 font-medium">{item.name}</span>
                          </div>
                          <span className="font-mono text-slate-400">
                            R$ {(item.price * item.qty).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-3 border-t border-slate-800 flex justify-between items-center">
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Valor do Pedido:</span>
                      <span className="text-base font-bold font-mono text-[#3ecf8e]">
                        R$ {cartTotalSum.toFixed(2)}
                      </span>
                    </div>
                  </div>
                )}

                {/* Customer Details Form */}
                <form onSubmit={handleSubmitOrder} className="space-y-5">
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold uppercase tracking-widest text-[#3ecf8e]">Dados do Cliente</span>
                    <hr className="border-slate-800/60" />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1">
                        <User className="w-3 h-3 text-slate-500" /> Nome do Cliente *
                      </label>
                      <input 
                        type="text" 
                        required
                        placeholder="Ex: Daniel Marcelino" 
                        className="w-full bg-slate-900 text-slate-100 border border-slate-800 rounded-lg py-2.5 px-3.5 focus:border-[#3ecf8e] focus:ring-1 focus:ring-[#3ecf8e] outline-none text-xs transition-all font-sans"
                        value={clientName}
                        onChange={(e) => setClientName(e.target.value)}
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-500" /> Celular / Telefone
                      </label>
                      <input 
                        type="tel" 
                        placeholder="Ex: (11) 99999-9999" 
                        className="w-full bg-slate-900 text-slate-100 border border-slate-800 rounded-lg py-2.5 px-3.5 focus:border-[#3ecf8e] focus:ring-1 focus:ring-[#3ecf8e] outline-none text-xs transition-all font-sans"
                        value={clientPhone}
                        onChange={(e) => setClientPhone(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Delivery Options */}
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1">
                        <Truck className="w-3 h-3 text-slate-500" /> Tipo de Entrega
                      </label>
                      <div className="grid grid-cols-2 gap-2 bg-slate-900 p-1 border border-slate-800 rounded-lg">
                        <button
                          type="button"
                          onClick={() => setDeliveryMethod('ENTREGA')}
                          className={`py-1.5 rounded text-[11px] font-medium transition-all ${
                            deliveryMethod === 'ENTREGA' 
                              ? "bg-slate-800 text-white font-semibold border border-slate-700" 
                              : "text-slate-400 hover:text-white"
                          }`}
                        >
                          Entrega
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeliveryMethod('RETIRADA')}
                          className={`py-1.5 rounded text-[11px] font-medium transition-all ${
                            deliveryMethod === 'RETIRADA' 
                              ? "bg-slate-800 text-white font-semibold border border-slate-700" 
                              : "text-slate-400 hover:text-white"
                          }`}
                        >
                          Retirada Balcão
                        </button>
                      </div>
                    </div>

                    {/* Payment Option */}
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1">
                        <CreditCard className="w-3 h-3 text-slate-500" /> Forma de Pagamento
                      </label>
                      <select
                        className="w-full bg-slate-900 text-slate-100 border border-slate-800 rounded-lg py-2.5 px-3 focus:border-[#3ecf8e] outline-none text-xs"
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value as any)}
                      >
                        <option value="PIX">Pix (Instantâneo)</option>
                        <option value="CARTAO_CREDITO">Cartão de Crédito</option>
                        <option value="DINHEIRO">Dinheiro</option>
                      </select>
                    </div>
                  </div>

                  {deliveryMethod === 'ENTREGA' && (
                    <div className="space-y-2 animate-fade-in">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-500" /> Endereço Completo de Entrega *
                      </label>
                      <input 
                        type="text" 
                        required={deliveryMethod === 'ENTREGA'}
                        placeholder="Rua, Número, Bairro, Cidade - Estado" 
                        className="w-full bg-slate-900 text-slate-100 border border-slate-800 rounded-lg py-2.5 px-3.5 focus:border-[#3ecf8e] focus:ring-1 focus:ring-[#3ecf8e] outline-none text-xs transition-all"
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                      />
                    </div>
                  )}

                  <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Observações adicionais</label>
                    <textarea 
                      rows={2} 
                      placeholder="Ex: Retirar maionese, sem cebola, talher descartável..." 
                      className="w-full bg-slate-900 text-slate-100 border border-slate-800 rounded-lg py-2 px-3 focus:border-[#3ecf8e] focus:ring-1 focus:ring-[#3ecf8e] outline-none text-xs resize-none"
                      value={observations}
                      onChange={(e) => setObservations(e.target.value)}
                    ></textarea>
                  </div>

                  <div className="pt-4">
                    {getCartItemsList().length === 0 ? (
                      <div className="text-center p-4 bg-slate-900 rounded-xl border border-dashed border-slate-800 text-xs text-slate-500">
                        Adicione pelo menos um item acima para liberar o envio do pedido.
                      </div>
                    ) : (
                      <button 
                        type="submit" 
                        id="btn-place-order"
                        disabled={isSubmitting}
                        className="w-full bg-[#3ecf8e] hover:bg-[#28ad72] text-[#1c1c1c] font-black py-3 px-4 rounded-xl transition-all duration-150 uppercase tracking-widest text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/10 active:scale-98 disabled:opacity-50"
                      >
                        {isSubmitting ? (
                          <>
                            <RotateCw className="w-4 h-4 animate-spin text-slate-950" />
                            Registrando Pedido...
                          </>
                        ) : (
                          <>
                            Enviar Pedido ao Supabase
                            <ArrowRight className="w-4 h-4 text-slate-950" />
                          </>
                        )}
                      </button>
                    )}
                  </div>
                  
                  {/* Database Mode Warning Indicator */}
                  <div className="flex items-center gap-2 bg-slate-900/50 p-2 text-[10px] text-slate-500 border border-slate-800/40 rounded-lg">
                    <Info className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                    <span>
                      {supabaseConfig.url ? (
                        <>Conectado ao Supabase físico em <span className="font-mono text-emerald-400">{supabaseConfig.url.substring(0, 24)}...</span></>
                      ) : (
                        <>Sem credenciais registradas. O app irá simular localmente a gravação do pedido.</>
                      )}
                    </span>
                  </div>
                </form>
              </div>
            )}

            {/* TAB: DATABASE CONFIGURATION */}
            {clientTab === 'config' && (
              <div id="supabase-config-form" className="space-y-6">
                <div className="bg-[#121214] p-5 rounded-2xl border border-slate-800 space-y-4">
                  <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                    <Database className="w-4 h-4 text-[#3ecf8e]" />
                    <h3 className="font-bold text-xs uppercase tracking-widest text-white">Conexão do Cliente (Supabase)</h3>
                  </div>

                  <p className="text-[11px] text-slate-400 leading-relaxed font-sans">
                    Insira as chaves do seu projeto **Supabase** para realizar gravações e leituras em tempo real na sua própria nuvem. As configurações são armazenadas com segurança em seu navegador.
                  </p>

                  <div className="space-y-4 pt-2">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1">
                        Supabase URL
                      </label>
                      <input
                        type="text"
                        placeholder="https://suaconta.supabase.co"
                        className="w-full bg-slate-900 border border-slate-800 focus:border-[#3ecf8e] text-slate-200 text-xs rounded-lg p-2.5 font-mono"
                        value={tempSupaUrl}
                        onChange={(e) => setTempSupaUrl(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1">
                        Supabase Anon Key
                      </label>
                      <input
                        type="password"
                        placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                        className="w-full bg-slate-900 border border-slate-800 focus:border-[#3ecf8e] text-slate-200 text-xs rounded-lg p-2.5 font-mono"
                        value={tempSupaKey}
                        onChange={(e) => setTempSupaKey(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="pt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={handleSaveConfigs}
                      className="flex-1 bg-slate-800 hover:bg-slate-700 text-white font-bold py-2 rounded-lg text-xs cursor-pointer transition text-center"
                    >
                      Salvar Supabase
                    </button>
                    {supabaseConfig.url && (
                      <button
                        type="button"
                        onClick={() => {
                          localStorage.removeItem("PT_SUPABASE_URL");
                          localStorage.removeItem("PT_SUPABASE_ANON_KEY");
                          setSupabaseConfig({ url: "", anonKey: "" });
                          setTempSupaUrl("");
                          setTempSupaKey("");
                          alert("Configurações do Supabase redefinidas.");
                        }}
                        className="px-3 bg-red-950/40 text-red-400 hover:bg-red-900/40 font-bold rounded-lg text-xs cursor-pointer transition text-center"
                      >
                        Resetar
                      </button>
                    )}
                  </div>
                </div>

                {/* SQL EDITOR SCRIPTS */}
                <div className="bg-[#121214] p-5 rounded-2xl border border-slate-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-[#3ecf8e]">
                      <Terminal className="w-4 h-4" /> Script Inicial da Tabela
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyText(supabaseSQLCode, 'supa-sql')}
                      className="text-[10px] flex items-center gap-1 bg-slate-800 hover:bg-slate-700 px-2.5 py-1 rounded text-slate-300 font-bold transition cursor-pointer"
                    >
                      {copiedStates['supa-sql'] ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" /> Copiado!
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" /> Copiar SQL
                        </>
                      )}
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-400 leading-relaxed font-sans">
                    Copie e execute o comando abaixo no **SQL Editor** do Supabase para criar a tabela com os campos necessários de controle e desativar restrições básicas RLS:
                  </p>

                  <pre className="text-[10px] text-slate-300 bg-slate-950 p-3.5 rounded-lg border border-slate-800/80 overflow-x-auto max-h-40 font-mono leading-relaxed">
                    {supabaseSQLCode}
                  </pre>
                </div>
              </div>
            )}
          </div>

          {/* Footer Logo of client space */}
          <div className="p-8 md:p-12 border-t border-slate-800/60 bg-slate-900/30 flex justify-between items-center text-xs text-slate-500">
            <span>Client Order Form Widget</span>
            <div className="flex items-center gap-1.5 font-mono text-emerald-500">
              <span className="inline-block w-2 bg-[#3ecf8e] h-2 rounded-full animate-pulse"></span>
              <span>Supabase Module v2</span>
            </div>
          </div>
        </section>

        {/* RIGHT WORKSPACE: ADMIN NEON CONTROL CENTER */}
        <section 
          id="admin-neon-section" 
          className={`bg-[#f8fafc] text-slate-900 flex flex-col justify-between transition-all duration-300 ${
            activePane === 'admin' ? 'block' : 'hidden lg:flex'
          }`}
        >
          {/* Main workspace */}
          <div className="p-8 md:p-12 space-y-8">
            <div className="flex items-center justify-between border-b border-slate-200 pb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-indigo-600 rounded-full flex items-center justify-center text-white shadow-lg shadow-indigo-500/20">
                  <Sliders className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900 tracking-wide">Painel de Controle (Neon)</h2>
                  <p className="text-xs text-slate-500 font-sans">Monitor de pedidos e trâmite com Neon Postgres</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={fetchAdminOrders}
                  disabled={isLoadingAdmin}
                  className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg hover:text-slate-900 transition-colors cursor-pointer"
                  title="Atualizar Pedidos"
                >
                  <RotateCw className={`w-4 h-4 ${isLoadingAdmin ? 'animate-spin' : ''}`} />
                </button>
                <span className={`text-[10px] uppercase font-black px-2.5 py-1 rounded-full ${
                  dbSource === 'neon' 
                    ? "bg-indigo-100 text-indigo-700 border border-indigo-200" 
                    : "bg-amber-100 text-amber-800 border border-amber-200 animate-pulse"
                }`}>
                  {dbSource === 'neon' ? "Neon Real" : "Modo Simulado"}
                </span>
              </div>
            </div>

            {/* Quick Metrics (Geometric Boxes) */}
            <div id="admin-kpi-grid" className="grid grid-cols-3 gap-3">
              <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-sm text-left">
                <span className="text-[9px] uppercase font-bold text-slate-400 tracking-widest block">Receita Bruta</span>
                <span className="text-base font-bold font-mono text-indigo-600 block mt-1">R$ {totalRevenue.toFixed(2)}</span>
                <span className="text-[9px] text-slate-400 mt-0.5 block">Excl. Cancelados</span>
              </div>
              <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-sm text-left">
                <span className="text-[9px] uppercase font-bold text-slate-400 tracking-widest block">Pendentes / Preparo</span>
                <span className="text-base font-bold font-mono text-amber-600 block mt-1">{pendingCount}</span>
                <span className="text-[9px] text-slate-400 mt-0.5 block">Pedidos Ativos</span>
              </div>
              <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-sm text-left">
                <span className="text-[9px] uppercase font-bold text-slate-400 tracking-widest block">Entregues</span>
                <span className="text-base font-bold font-mono text-emerald-600 block mt-1">{completedCount}</span>
                <span className="text-[9px] text-slate-400 mt-0.5 block">Sucesso total</span>
              </div>
            </div>

            {/* NEON CONTROL PANEL AND TABLES INITIALIZATION */}
            <div className="bg-slate-100 rounded-2xl p-5 border border-slate-200/80 space-y-4">
              <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 border-b border-slate-200 pb-3">
                <span className="text-xs font-bold uppercase tracking-widest text-slate-700 flex items-center gap-1.5 font-sans">
                  <Database className="w-4 h-4 text-indigo-600" />
                  Instância Neon Postgres
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleSetupNeon}
                    disabled={!neonConfig.databaseUrl}
                    className="text-[10px] inline-flex items-center gap-1 bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-40 font-bold px-3 py-1 rounded cursor-pointer transition"
                  >
                    Setup Tabela Real
                  </button>
                  <button
                    type="button"
                    onClick={handleInsertNeonMockData}
                    className="text-[10px] inline-flex items-center gap-1 bg-white hover:bg-slate-200 border border-slate-300 text-slate-700 font-bold px-3 py-1 rounded cursor-pointer transition"
                  >
                    Gerar Clientes Demo
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-[9px] font-bold uppercase tracking-widest text-slate-500 block">
                    NEON_DATABASE_URL (Connection String)
                  </label>
                  <div className="relative">
                    <input 
                      type="password"
                      placeholder="postgresql://daniel:senha@ep-teste.us-east-1.aws.neon.tech/neondb?sslmode=require"
                      className="w-full text-slate-800 bg-white border border-slate-300 rounded-lg py-2 pl-3 pr-24 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none text-xs font-mono"
                      value={tempNeonUrl}
                      onChange={(e) => setTempNeonUrl(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={handleSaveConfigs}
                      className="absolute right-1.5 top-1.5 text-[9px] bg-indigo-500 hover:bg-indigo-600 font-bold text-white px-2.5 py-1 rounded cursor-pointer"
                    >
                      Salvar URL
                    </button>
                  </div>
                </div>

                {neonTestStatus === 'testing' && (
                  <p className="text-[10px] text-indigo-600 animate-pulse font-sans">Enviando comando de migração para o Neon Postgres...</p>
                )}
                {neonTestStatus === 'success' && (
                  <p className="text-[10px] text-emerald-600 font-medium font-sans">✔ {neonSetupMsg}</p>
                )}
                {neonTestStatus === 'err' && (
                  <p className="text-[10px] text-red-600 font-medium font-sans">❌ Falha: {neonSetupMsg}</p>
                )}

                <div className="flex items-center justify-between">
                  <p className="text-[10.5px] text-slate-500 font-sans">
                    Você pode colar sua string de conexão Neon acima para utilizarmos uma tabela real para o Admin.
                  </p>
                  {dbSource === 'simulated' && adminOrders.length > 0 && (
                    <button
                      onClick={handleClearSimulated}
                      className="text-[10px] text-red-500 hover:underline cursor-pointer ml-4 shrink-0 font-bold"
                    >
                      Limpar Pedidos na RAM
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* ORDERS MANAGER LIST FILTER */}
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-xs font-bold uppercase tracking-widest text-[#6366f1] block">
                  Fila de Atendimento ({filteredOrders.length} pedidos)
                </span>

                <div className="relative flex-1 max-w-xs">
                  <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Filtrar por nome, cel ou ID..."
                    className="w-full text-xs pl-8 pr-3 py-1.5 bg-white border border-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 rounded-lg text-slate-800"
                    value={adminSearch}
                    onChange={(e) => setAdminSearch(e.target.value)}
                  />
                </div>
              </div>

              {/* Filtering Pills */}
              <div className="flex flex-wrap gap-1.5">
                {(['TODOS', 'PENDENTE', 'PREPARANDO', 'ENTREGUE', 'CANCELADO'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setAdminFilter(status)}
                    className={`text-[10px] font-bold px-3 py-1.5 rounded-full uppercase tracking-tight transition cursor-pointer ${
                      adminFilter === status
                        ? "bg-slate-900 text-white"
                        : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {status === 'TODOS' ? "Todos" : status}
                  </button>
                ))}
              </div>

              {/* LIST OF ORDERS */}
              {filteredOrders.length === 0 ? (
                <div id="no-orders-alert" className="bg-white border border-dashed border-slate-200 rounded-2xl p-12 text-center text-slate-500 space-y-3">
                  <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto text-slate-400">
                    <FileText className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="font-bold text-slate-700 text-sm">Nenhum pedido encontrado</p>
                    <p className="text-xs text-slate-400 mt-1">Insira um novo pedido no portal do cliente à esquerda ou mude os filtros acima.</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                  {filteredOrders.map((order) => {
                    const statusConfig = getStatusLabelAndColor(order.status);
                    const items = parseItems(order.items);
                    const timeString = new Date(order.created_at).toLocaleTimeString('pt-BR', {
                      hour: '2-digit',
                      minute: '2-digit'
                    });
                    const dateString = new Date(order.created_at).toLocaleDateString('pt-BR', {
                      day: '2-digit',
                      month: 'short'
                    });

                    return (
                      <div 
                        key={order.id} 
                        className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4 hover:border-indigo-200 transition-all text-left relative"
                      >
                        {/* Order Identity & Header */}
                        <div className="flex justify-between items-start">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">
                                #{order.id}
                              </span>
                              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                                <Clock className="w-3 h-3" /> {dateString} às {timeString}
                              </span>
                            </div>
                            <h4 className="font-bold text-slate-900 text-sm mt-1">{order.customer_name}</h4>
                            {order.phone && (
                              <p className="text-xs text-slate-500 font-mono mt-0.5">{order.phone}</p>
                            )}
                          </div>

                          <div className="text-right flex flex-col items-end gap-1.5">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border flex items-center gap-1 ${statusConfig.bg}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${statusConfig.dot}`}></span>
                              {statusConfig.label}
                            </span>
                            <span className="font-mono text-sm font-black text-slate-800">
                              R$ {Number(order.total_price).toFixed(2)}
                            </span>
                          </div>
                        </div>

                        {/* Order list of parsed items */}
                        <div className="bg-slate-50 p-3 rounded-lg border border-slate-100/80 text-xs">
                          <p className="text-[9px] uppercase font-bold text-slate-400 tracking-wider mb-2">Itens Selecionados</p>
                          <div className="space-y-1.5 divide-y divide-slate-200/40">
                            {items.map((item, idx) => (
                              <div key={`${item.id}-${idx}`} className="flex justify-between items-center py-1 first:pt-0 last:pb-0">
                                <span className="text-slate-700">
                                  <strong className="text-slate-900 font-semibold">{item.qty}x</strong> {item.name}
                                </span>
                                <span className="text-slate-400 font-mono text-[11px]">R$ {(item.price * item.qty).toFixed(2)}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Delivery address & meta details */}
                        <div className="grid grid-cols-2 gap-4 text-[11px] border-t border-slate-100 pt-3">
                          <div>
                            <span className="font-semibold text-slate-400 block uppercase tracking-tight">Entrega / Retirada</span>
                            <p className="text-slate-700 font-medium mt-0.5 flex items-center gap-1">
                              {order.delivery_method === 'ENTREGA' ? (
                                <>
                                  <Truck className="w-3 h-3 text-slate-400" />
                                  <span>Enviar para Endereço</span>
                                </>
                              ) : (
                                <>
                                  <MapPin className="w-3 h-3 text-slate-400" />
                                  <span>Virá retirar</span>
                                </>
                              )}
                            </p>
                            {order.delivery_method === 'ENTREGA' && order.delivery_address && (
                              <p className="text-[10px] text-slate-500 mt-0.5 italic leading-snug line-clamp-2">{order.delivery_address}</p>
                            )}
                          </div>

                          <div>
                            <span className="font-semibold text-slate-400 block uppercase tracking-tight">Pagamento</span>
                            <p className="text-slate-700 font-medium mt-0.5">
                              {order.payment_method === 'PIX' ? "Pix ⚡" : order.payment_method === 'CARTAO_CREDITO' ? "Cartão Cred." : "Dinheiro 💵"}
                            </p>
                            {order.observations && (
                              <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">Obs: "{order.observations}"</p>
                            )}
                          </div>
                        </div>

                        {/* Interactive Status Changer Action Bar */}
                        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/50 p-2.5 rounded-lg">
                          <span className="text-[10px] font-bold text-slate-500 uppercase">Alterar Status:</span>
                          <div className="flex gap-1">
                            {(['PENDENTE', 'PREPARANDO', 'ENTREGUE', 'CANCELADO'] as const).map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => handleUpdateStatus(order.id, st)}
                                className={`text-[9px] font-bold px-2 py-1 rounded transition cursor-pointer hover:bg-slate-200 ${
                                  order.status === st 
                                    ? "bg-slate-950 text-white hover:bg-slate-900" 
                                    : "bg-white border border-slate-200 text-slate-600"
                                }`}
                              >
                                {st === 'PENDENTE' ? 'Pendente' : st === 'PREPARANDO' ? 'Preparo' : st === 'ENTREGUE' ? 'Entregue' : 'Cancelar'}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* DUAL DATABASE EXPLANATION CARDS */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3 shadow-sm text-left">
              <span className="text-[11px] font-black uppercase text-indigo-500 tracking-wider">Por que essa arquitetura dividida?</span>
              <p className="text-xs text-slate-600 leading-relaxed font-sans">
                Seu desejo de usar dois bancos distintos foi respeitado. O formulário do cliente grava no **Supabase** de forma autônoma. O painel administrativo lê e monitora os pedidos de atendimento gravados na tabela Postgres do **Neon**.
              </p>
              <div className="p-3 bg-slate-50 rounded-lg text-[10.5px] text-slate-500 leading-relaxed space-y-1">
                <span className="font-bold text-slate-700 block">Como ler um com dados do outro?</span>
                <p>
                  Para sincronizá-los, você poderá criar uma **Edge Function** no Supabase direcionada ao webhook do Neon, ou um script cron que consulte as inserções com `SELECT` no Supabase e faça o correspondente `INSERT` no Neon.
                </p>
              </div>
            </div>
          </div>

          {/* Footer of Neon panel */}
          <div className="p-8 md:p-12 border-t border-slate-200 bg-slate-100/50 flex justify-between items-center text-xs text-slate-500">
            <span>Admin Control Panel Widget</span>
            <div className="flex items-center gap-1.5 font-mono text-indigo-600">
              <span className="inline-block w-2 bg-indigo-500 h-2 rounded-full animate-pulse"></span>
              <span>Neon Module v1.1.0</span>
            </div>
          </div>
        </section>

      </main>

      {/* QUICK FLOATING SYSTEM NOTICE FOR LOCAL STORAGE STATUS */}
      <footer id="app-system-footer" className="bg-[#0f172a] border-t border-slate-800 py-6 px-8 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 font-sans">
          <span>Gestor de Pedidos Dual © 2026</span>
          <div className="flex flex-wrap justify-center gap-4 text-[11px]">
            <span className="flex items-center gap-1">
              Supabase Status: <strong className={supabaseConfig.url ? "text-[#3ecf8e]" : "text-amber-500 font-normal"}>{supabaseConfig.url ? "Conectado" : "Simulado"}</strong>
            </span>
            <span className="text-slate-700">|</span>
            <span className="flex items-center gap-1">
              Neon Status: <strong className={neonConfig.databaseUrl ? "text-indigo-400" : "text-amber-500 font-normal"}>{neonConfig.databaseUrl ? "Conectado" : "Simulado"}</strong>
            </span>
          </div>
          <span className="text-[10px] text-slate-600 bg-slate-900 border border-slate-800 px-2 py-0.5 rounded">
            Geometric Balance Design Edition
          </span>
        </div>
      </footer>
    </div>
  );
}
