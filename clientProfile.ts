export interface ClientPayment {
  id: string;
  numP: string;
  dateP: string;
  montant: number;
}

export interface ClientProfile {
  id: string;
  num: string;
  dateBl: string;
  nom: string;
  tel: string;
  monture: string;
  verre: string;
  odLoin: string;
  ogLoin: string;
  odPres: string;
  ogPres: string;
  eip: string;
  add: string;
  vision: string;
  prix: number;
  avance: number;
  reste: number;
  payments: ClientPayment[];
  createdAt: string;
  societe?: string;
  ice?: string;
  od?: string;
  og?: string;
}
