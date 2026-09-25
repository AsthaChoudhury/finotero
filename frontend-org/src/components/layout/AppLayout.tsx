import type { FC } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';

// Matches the HTML's <div class="shell"><nav class="rail">...<main class="main">
//   ...</main></div>. No shared TopBar — each page owns its own ".top" block
// (renderTop() rebuilds #top per-view in the HTML), see Home.tsx/Customer.tsx.
export const AppLayout: FC = () => {
    return (
        <div className="shell">
            <Sidebar isAdmin userName="Priya" />
            <main className="main">
                <Outlet />
            </main>
        </div>
    );
};

export default AppLayout;