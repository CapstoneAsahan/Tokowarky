export type UserRole = "owner" | "cashier";

export interface SessionUser {
  id: string;
  name: string;
  username: string;
  role: UserRole;
}

export interface CategoryDTO {
  id: string;
  name: string;
  slug: string;
  icon: string;
  color: string;
  is_active: boolean;
  _count?: {
    products: number;
  };
}

export interface ProductDTO {
  id: string;
  sku: string;
  name: string;
  category_id: string;
  unit: string;
  variant: string | null;
  cost_price: number;
  sell_price: number;
  current_stock: number;
  min_stock: number;
  icon: string;
  color: string;
  image_url?: string | null;
  is_archived: boolean;
  categories?: {
    id: string;
    name: string;
    slug: string;
    icon: string;
    color: string;
  };
}

export interface SupplierDTO {
  id: string;
  name: string;
  contact: string | null;
  lead_time_days: number;
  delivery_days: string | null;
  notes: string | null;
  is_active: boolean;
}

export interface CartItem {
  product: ProductDTO;
  qty: number;
}
