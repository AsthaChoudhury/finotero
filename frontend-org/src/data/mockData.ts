// src/data/mockData.ts
import type { Lead, Lender, OverviewMetrics } from '../types/index';

export const mockMetrics: OverviewMetrics = {
    totalLeads: 124,
    totalLenders: 18,
    activeApplications: 42,
    fundedAmount: '$1.85M',
};

export const mockLeads: Lead[] = [
    { id: 'LD-101', name: 'John Doe', email: 'john@example.com', amount: 25000, status: 'Approved', date: '2026-03-20' },
    { id: 'LD-102', name: 'Sarah Smith', email: 'sarah@example.com', amount: 50000, status: 'In Review', date: '2026-03-21' },
    { id: 'LD-103', name: 'Michael Brown', email: 'michael@example.com', amount: 15000, status: 'New', date: '2026-03-22' },
    { id: 'LD-104', name: 'Emily Davis', email: 'emily@example.com', amount: 80000, status: 'Rejected', date: '2026-03-22' },
];

export const mockLenders: Lender[] = [
    { id: 'LND-01', name: 'Apex Capital', category: 'Commercial', interestRate: '5.4%', maxLoanAmount: 500000, status: 'Active' },
    { id: 'LND-02', name: 'BlueSky Credit', category: 'Personal', interestRate: '7.1%', maxLoanAmount: 50000, status: 'Active' },
    { id: 'LND-03', name: 'Vanguard Lenders', category: 'Mortgage', interestRate: '4.2%', maxLoanAmount: 1000000, status: 'Pending' },
];