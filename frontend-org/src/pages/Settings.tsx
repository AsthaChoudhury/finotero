import React from 'react';
import { User, Bell, Save } from 'lucide-react';

export const Settings: React.FC = () => {
    return (
        <div className="max-w-4xl space-y-8">
            {/* Account Details Form */}
            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-6">
                <div className="flex items-center space-x-3 pb-4 border-b border-slate-100">
                    <div className="p-2 bg-slate-100 text-slate-700 rounded-lg">
                        <User className="w-5 h-5" />
                    </div>
                    <div>
                        <h3 className="font-semibold text-slate-900">Profile Settings</h3>
                        <p className="text-xs text-slate-500">Update your personal and organization profile info.</p>
                    </div>
                </div>

                <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                        <input
                            type="text"
                            defaultValue="John Doe"
                            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                        <input
                            type="email"
                            defaultValue="john@finotero.com"
                            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                        />
                    </div>
                </div>
            </div>

            {/* Preferences Section */}
            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-6">
                <div className="flex items-center space-x-3 pb-4 border-b border-slate-100">
                    <div className="p-2 bg-slate-100 text-slate-700 rounded-lg">
                        <Bell className="w-5 h-5" />
                    </div>
                    <div>
                        <h3 className="font-semibold text-slate-900">Notifications</h3>
                        <p className="text-xs text-slate-500">Configure how you receive financial updates and alerts.</p>
                    </div>
                </div>

                <div className="mt-6 space-y-4">
                    <label className="flex items-center justify-between cursor-pointer">
                        <div>
                            <p className="text-sm font-medium text-slate-800">Email Notifications</p>
                            <p className="text-xs text-slate-500">Receive summary digests of weekly activity.</p>
                        </div>
                        <input type="checkbox" defaultChecked className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500" />
                    </label>
                    <label className="flex items-center justify-between cursor-pointer">
                        <div>
                            <p className="text-sm font-medium text-slate-800">Transaction Alerts</p>
                            <p className="text-xs text-slate-500">Get notified immediately when transactions exceed $1,000.</p>
                        </div>
                        <input type="checkbox" defaultChecked className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500" />
                    </label>
                </div>
            </div>

            {/* Save Action */}
            <div className="flex justify-end">
                <button
                    type="button"
                    className="inline-flex items-center space-x-2 px-5 py-2.5 text-xs font-semibold text-white bg-emerald-600 rounded-lg shadow-sm hover:bg-emerald-700 transition-colors"
                >
                    <Save className="w-4 h-4" />
                    <span>Save Changes</span>
                </button>
            </div>
        </div>
    );
};

export default Settings;