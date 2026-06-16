export interface OrderItem {
  id: string;
  name: string;
  qty: number;
  price: number;
}

export interface Order {
  id: string | number;
  customer_name: string;
  phone: string;
  items: string | OrderItem[]; // parsed as OrderItem[] in frontend, stored as string/JSON in DB
  total_price: number;
  delivery_address: string;
  delivery_method: 'ENTREGA' | 'RETIRADA';
  payment_method: 'PIX' | 'CARTAO_CREDITO' | 'DINHEIRO';
  status: 'PENDENTE' | 'PREPARANDO' | 'ENTREGUE' | 'CANCELADO';
  observations?: string;
  created_at: string;
}

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export interface NeonConfig {
  databaseUrl: string;
}
