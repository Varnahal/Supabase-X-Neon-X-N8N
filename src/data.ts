export interface MenuItem {
  id: string;
  name: string;
  category: string;
  description: string;
  price: number;
}

export const MENU_ITEMS: MenuItem[] = [
  {
    id: "1",
    name: "Hambúrguer Gourmet Especial",
    category: "Hambúrgueres",
    description: "Pão de brioche, blend bovino 150g, queijo cheddar derretido, cebola caramelizada e maionese da casa.",
    price: 38.90
  },
  {
    id: "2",
    name: "Pizza Artesanal Frango c/ Catupiry",
    category: "Pizzas",
    description: "Molho de tomate artesanal, muçarela premium, frango desfiado temperado, requeijão Catupiry original e orégano.",
    price: 54.00
  },
  {
    id: "3",
    name: "Batata Frita Rústica",
    category: "Acompanhamentos",
    description: "Batatas rústicas fritas com casca, temperadas com sal, alecrim fresco e páprica defumada.",
    price: 18.00
  },
  {
    id: "4",
    name: "Refrigerante Cola 2L",
    category: "Bebidas",
    description: "Garrafa de refrigerante cola sabor original super gelado.",
    price: 10.00
  },
  {
    id: "5",
    name: "Suco Natural de Laranja 500ml",
    category: "Bebidas",
    description: "Suco 100% natural, espremido na hora. Sem adição de açúcar ou água.",
    price: 8.50
  },
  {
    id: "6",
    name: "Brownie de Chocolate com Sorvete",
    category: "Sobremesas",
    description: "Brownie de chocolate belga quentinho servido com uma bola de sorvete artesanal de creme e calda de chocolate.",
    price: 24.00
  }
];
