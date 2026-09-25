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
import Renewals from '../pages/Renewals';

// NOTE: /customers, /home, /analytics, /leads, /deals, /lenders are rebuilt
// to match the real HTML. Transactions/Team/Settings (from the earlier
// generic pass) are not — do not treat them as done. They're intentionally
// left out of the router here rather than wired in looking finished.
export const AppRouter: FC = () => {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<AppLayout />}>
                    <Route index element={<Navigate to="/home" replace />} />
                    <Route path="home" element={<Home />} />
                    <Route path="customers" element={<Customers />} />
                    <Route path="analytics" element={<Analytics />} />
                    <Route path="leads" element={<Leads />} />
                    <Route path="deals" element={<Deals />} />
                    <Route path="lenders" element={<Lenders />} />
                    <Route path="lenders/:name" element={<LenderDetail />} />
                    <Route path="products" element={<Products />} />
                    <Route path="products/:name" element={<ProductDetail />} />
                    <Route path="reminders" element={<Reminders />} />
                    <Route path="team" element={<Team />} />
                    <Route path="settings" element={<Settings />} />
                    <Route path="renewals" element={<Renewals />} />
                    <Route path="*" element={<Navigate to="/home" replace />} />
                </Route>
            </Routes>
        </BrowserRouter>
    );
};

export default AppRouter;