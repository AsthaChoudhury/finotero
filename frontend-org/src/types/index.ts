//dummy:-


// src/types/index.ts

export interface Lead {
    id: string;
    name: string;
    email: string;
    amount: number;
    status: 'New' | 'In Review' | 'Approved' | 'Rejected';
    date: string;
}

export interface Lender {
    id: string;
    name: string;
    category: string;
    interestRate: string;
    maxLoanAmount: number;
    status: 'Active' | 'Pending' | 'Inactive';
}

export interface OverviewMetrics {
    totalLeads: number;
    totalLenders: number;
    activeApplications: number;
    fundedAmount: string;
}