import type { FC } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout';
import Customers from '../pages/Customer';
import Home from '../pages/Home';
import Analytics from '../pages/Analytics';
import Leads from '../pages/Leads';
import Deals from '../pages/Deals';
import Lenders from '../pages/Lenders';
import LenderDetail from '../pages/LenderDetail';
import Products from '../pages/Products';
import ProductDetail from '../pages/ProductDetail';
import Reminders from '../pages/Reminders';
import Team from '../pages/Team';
import Settings from '../pages/Settings';
import Import from '../pages/Import';
import Renewals from '../pages/Renewals';
import FileDetail from '../pages/FileDetail';
import Documents from '../pages/Documents';
import CustomerDetail from '../pages/CustomerDetail';
import Login from '../pages/Login';
import ForceChange from '../pages/ForceChange';
import { AuthProvider, useAuth } from '../context/AuthContext';

// Gates the whole app behind sign-in. Matches the HTML's own three states:
// no session -> renderLogin(), signed in but mustChange -> renderForceChange(),
// otherwise the normal shell.
const Gate: FC = () => {
    const { currentUser, mustChangePassword, isLoading } = useAuth();
    if (isLoading) return <div className="empty" style={{ padding: 40, textAlign: 'center' }}>Loading…</div>;
    if (!currentUser) return <Login />;
    if (mustChangePassword) return <ForceChange />;
    return <AppLayout />;
};

// NOTE: /customers, /home, /analytics, /leads, /deals, /lenders are rebuilt
// to match the real HTML. Transactions/Team/Settings (from the earlier
// generic pass) are not — do not treat them as done. They're intentionally
// left out of the router here rather than wired in looking finished.
export const AppRouter: FC = () => {
    return (
        <AuthProvider>
            <BrowserRouter>
                <Routes>
                    <Route path="/" element={<Gate />}>
                        <Route index element={<Navigate to="/home" replace />} />
                        <Route path="home" element={<Home />} />
                        <Route path="customers" element={<Customers />} />
                        <Route path="analytics" element={<Analytics />} />
                        <Route path="leads" element={<Leads />} />
                        <Route path="deals" element={<Deals />} />
                        <Route path="lenders" element={<Lenders />} />
                        <Route path="lenders/:name" element={<LenderDetail />} />
                        <Route path="products" element={<Products />} />
                        <Route path="products/:id" element={<ProductDetail />} />
                        <Route path="reminders" element={<Reminders />} />
                        <Route path="team" element={<Team />} />
                        <Route path="settings" element={<Settings />} />
                        <Route path="import" element={<Import />} />
                        <Route path="renewals" element={<Renewals />} />
                        <Route path="file/:id" element={<FileDetail />} />
                        <Route path="documents" element={<Documents />} />
                        <Route path="customers/:id" element={<CustomerDetail />} />
                        <Route path="*" element={<Navigate to="/home" replace />} />
                    </Route>
                </Routes>
            </BrowserRouter>
        </AuthProvider>
    );
};

export default AppRouter;
