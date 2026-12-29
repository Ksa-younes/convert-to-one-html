export interface CreditLog {
  id: string;
  type: 'add' | 'subtract';
  amount: number;
  previousBalance: number;
  newBalance: number;
  timestamp: string; // ISO string or formatted date
  note?: string;
}

export interface CreditClient {
  id: string;
  name: string;
  descriptionOrPhone: string;
  amount: number;
  createdAt: string;
  logs: CreditLog[];
}
