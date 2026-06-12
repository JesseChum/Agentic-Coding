export interface Category {
  id: number;
  name: string;
  color: string;
  monthly_budget: number | null;
}

export interface Transaction {
  id: number;
  amount: number;
  description: string;
  category_id: number | null;
  category_name: string | null;
  category_color: string | null;
  date: string;
  type: 'expense' | 'income';
  regret_rating: number | null;
  regret_note: string | null;
  created_at: string;
}

export interface WishlistItem {
  id: number;
  amount: number;
  description: string;
  category_id: number | null;
  category_name: string | null;
  category_color: string | null;
  added_at: string;
  unlock_at: string;
  status: 'pending' | 'converted' | 'resisted';
  resolved_at: string | null;
}

export interface Subscription {
  id: number;
  name: string;
  amount: number;
  billing_cycle: 'monthly' | 'annual' | 'weekly';
  category_id: number | null;
  category_name: string | null;
  category_color: string | null;
  usage_rating: number | null;
  next_billing_date: string | null;
  is_active: number;
}

export interface RegretRating {
  id: number;
  transaction_id: number;
  rating: number;
  note: string | null;
  rated_at: string;
  description: string;
  amount: number;
  date: string;
  category_name: string | null;
  category_color: string | null;
}

export interface RegretScore {
  id: number;
  name: string;
  color: string;
  rated_count: number;
  avg_rating: number;
  regretted_count: number;
  total_spent: number;
}

export interface DashboardSummary {
  month: string;
  total_expenses: number;
  total_income: number;
  net_balance: number;
  impulse_saves_count: number;
  impulse_money_saved: number;
  regret_avg_rating: number | null;
  regret_score_pct: number | null;
  budget_status: Array<{
    id: number;
    name: string;
    color: string;
    monthly_budget: number;
    spent: number | null;
  }>;
}

export interface Personality {
  type: string;
  emoji: string;
  description: string;
  trait: string;
}

export interface Settings {
  hourly_rate?: string;
  display_name?: string;
}
