export type Role = 'admin' | 'agent';

export interface User {
  id: string;
  name: string;
  username: string;
  role: Role;
  pinHash: string | null;
  mustChange: boolean;
}
