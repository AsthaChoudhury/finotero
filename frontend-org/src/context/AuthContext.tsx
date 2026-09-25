// import React, { createContext, useContext, useState } from 'react';
// import type { UserRole } from '../types';
// import { CURRENT_USER } from '../services/mockData';

// interface AuthContextType {
//     user: User | null;
//     login: (email: string, role: UserRole) => void;
//     logout: () => void;
//     switchRole: (role: UserRole) => void;
// }

// const AuthContext = createContext<AuthContextType | undefined>(undefined);

// export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
//     const [user, setUser] = useState<User | null>(CURRENT_USER);

//     const login = (email: string, role: UserRole) => {
//         setUser({
//             id: 'usr-1',
//             name: email.split('@')[0] || 'User',
//             email,
//             role,
//             avatarUrl: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150',
//         });
//     };

//     const logout = () => {
//         setUser(null);
//     };

//     const switchRole = (role: UserRole) => {
//         if (user) {
//             setUser({ ...user, role });
//         }
//     };

//     return (
//         <AuthContext.Provider value={{ user, login, logout, switchRole }}>
//             {children}
//         </AuthContext.Provider>
//     );
// };

// export const useAuth = (): AuthContextType => {
//     const context = useContext(AuthContext);
//     if (!context) {
//         throw new Error('useAuth must be used within an AuthProvider');
//     }
//     return context;
// };