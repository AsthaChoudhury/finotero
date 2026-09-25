import React from 'react';
import { ArrowUpDown, Download, Filter } from 'lucide-react';

export const Transactions: React.FC = () => {
    const transactions = [
        { id: 'TX-1001', party: 'Acme Corp', type: 'Income', amount: '+$2,400.00', status: 'Completed', date: 'Sep 22, 2026' },
        { id: 'TX-1002', party: 'Stripe Labs', type: 'Expense', amount: '-$350.00', status: 'Completed', date: 'Sep 21, 2026' },
        { id: 'TX-1003', party: 'Vercel Inc', type: 'Expense', amount: '-$120.00', status: 'Pending', date: 'Sep 20, 2026' },
        { id: 'TX-1004', party: 'Design Studio', type: 'Income', amount: '+$1,850.00', status: 'Completed', date: 'Sep 19, 2026' },
    ];

    return (
        <div className="space-y-6">
            {/* Controls Bar */}
            <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                    <button className="flex items-center space-x-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg shadow-sm hover:bg-slate-50 transition-colors">
                        <Filter className="w-3.5 h-3.5 text-slate-500" />
                        <span>Filter</span>
                    </button>
                    <button className="flex items-center space-x-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg shadow-sm hover:bg-slate-50 transition-colors">
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
                        <span>Sort</span>
                    </button>
                </div>

                <button className="flex items-center space-x-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 rounded-lg shadow-sm hover:bg-emerald-700 transition-colors">
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                </button>
            </div>

            {/* Transactions Table */}
            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                            <th className="px-6 py-3">Transaction ID</th>
                            <th className="px-6 py-3">Party</th>
                            <th className="px-6 py-3">Type</th>
                            <th className="px-6 py-3">Status</th>
                            <th className="px-6 py-3">Date</th>
                            <th className="px-6 py-3 text-right">Amount</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                        {transactions.map((tx) => (
                            <tr key={tx.id} className="hover:bg-slate-50/50 transition-colors">
                                <td className="px-6 py-4 font-mono text-xs font-medium text-slate-500">{tx.id}</td>
                                <td className="px-6 py-4 font-medium text-slate-900">{tx.party}</td>
                                <td className="px-6 py-4 text-xs text-slate-500">{tx.type}</td>
                                <td className="px-6 py-4">
                                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${tx.status === 'Completed'
                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                                        }`}>
                                        {tx.status}
                                    </span>
                                </td>
                                <td className="px-6 py-4 text-xs text-slate-500">{tx.date}</td>
                                <td className={`px-6 py-4 text-right font-semibold ${tx.amount.startsWith('+') ? 'text-emerald-600' : 'text-slate-900'}`}>
                                    {tx.amount}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default Transactions;