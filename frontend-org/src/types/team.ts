export type Role = 'admin' | 'agent';

export interface User {
    id: string;
    name: string;
    username: string;
    role: Role;
    pinHash: string | null; // never rendered — only whether it's set
    mustChange: boolean;
}