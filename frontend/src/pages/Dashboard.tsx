import React from 'react';
import { TrendingUp, ArrowUpRight, ArrowDownRight, DollarSign, Users, CreditCard } from 'lucide-react';

export const Dashboard: React.FC = () => {
    return (
        <div className="space-y-8">
            {/* Metric Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-white p-6 rounded-xl border border-slate-200/80 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Revenue</span>
                        <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                            <DollarSign className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="mt-4 flex items-baseline justify-between">
                        <span className="text-2xl font-bold text-slate-900">$45,231.89</span>
                        <span className="flex items-center text-xs font-semibold text-emerald-600">
                            <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" />
                            +20.1%
                        </span>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-xl border border-slate-200/80 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Expenses</span>
                        <div className="p-2 bg-rose-50 text-rose-600 rounded-lg">
                            <CreditCard className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="mt-4 flex items-baseline justify-between">
                        <span className="text-2xl font-bold text-slate-900">$12,405.00</span>
                        <span className="flex items-center text-xs font-semibold text-rose-600">
                            <ArrowDownRight className="w-3.5 h-3.5 mr-0.5" />
                            +4.1%
                        </span>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-xl border border-slate-200/80 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Active Users</span>
                        <div className="p-2 bg-sky-50 text-sky-600 rounded-lg">
                            <Users className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="mt-4 flex items-baseline justify-between">
                        <span className="text-2xl font-bold text-slate-900">+2,350</span>
                        <span className="flex items-center text-xs font-semibold text-emerald-600">
                            <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" />
                            +180.1%
                        </span>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-xl border border-slate-200/80 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Growth</span>
                        <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
                            <TrendingUp className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="mt-4 flex items-baseline justify-between">
                        <span className="text-2xl font-bold text-slate-900">+12.2%</span>
                        <span className="flex items-center text-xs font-semibold text-emerald-600">
                            <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" />
                            +1.2%
                        </span>
                    </div>
                </div>
            </div>

            {/* Overview Table */}
            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200/80 flex items-center justify-between">
                    <h3 className="font-semibold text-slate-800">Recent Transactions</h3>
                    <button className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 transition-colors">
                        View All
                    </button>
                </div>
                <div className="divide-y divide-slate-100">
                    <div className="px-6 py-4 flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                            <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center font-semibold text-xs text-slate-700">
                                AC
                            </div>
                            <div>
                                <p className="text-sm font-medium text-slate-900">Acme Corp</p>
                                <p className="text-xs text-slate-500">Subscription payment</p>
                            </div>
                        </div>
                        <div className="text-right">
                            <p className="text-sm font-semibold text-emerald-600">+$2,400.00</p>
                            <p className="text-xs text-slate-400">Today, 2:45 PM</p>
                        </div>
                    </div>

                    <div className="px-6 py-4 flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                            <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center font-semibold text-xs text-slate-700">
                                SL
                            </div>
                            <div>
                                <p className="text-sm font-medium text-slate-900">Stripe Labs</p>
                                <p className="text-xs text-slate-500">Software tooling</p>
                            </div>
                        </div>
                        <div className="text-right">
                            <p className="text-sm font-semibold text-slate-900">-$350.00</p>
                            <p className="text-xs text-slate-400">Yesterday</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;