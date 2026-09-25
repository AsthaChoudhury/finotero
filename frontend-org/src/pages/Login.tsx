// import React, { useState } from 'react';
// import { useAuth } from '../hooks/useAuth';
// import type { UserRole } from '../types/user';

// export const Login: React.FC = () => {
//     const { login } = useAuth();
//     const [email, setEmail] = useState('alex@finotero.com');
//     const [role, setRole] = useState<UserRole>('admin');

//     const handleSubmit = (e: React.FormEvent) => {
//         e.preventDefault();
//         if (email) {
//             login(email, role);
//         }
//     };

//     return (
//         <div style={{
//             minHeight: '100vh',
//             display: 'flex',
//             alignItems: 'center',
//             justifyContent: 'center',
//             backgroundColor: 'var(--bg, #0f172a)',
//             padding: '20px',
//             fontFamily: 'inherit'
//         }}>
//             <div style={{
//                 maxWidth: '400px',
//                 width: '100%',
//                 backgroundColor: '#ffffff',
//                 borderRadius: '12px',
//                 boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.3)',
//                 padding: '32px',
//                 border: '1px solid #e2e8f0'
//             }}>
//                 {/* Brand Header */}
//                 <div style={{ textAlign: 'center', marginBottom: '28px' }}>
//                     <div style={{
//                         display: 'inline-flex',
//                         alignItems: 'center',
//                         justifyContent: 'center',
//                         width: '48px',
//                         height: '48px',
//                         borderRadius: '10px',
//                         backgroundColor: '#0284c7',
//                         color: '#ffffff',
//                         fontWeight: 'bold',
//                         fontSize: '22px',
//                         marginBottom: '12px'
//                     }}>
//                         F
//                     </div>
//                     <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#0f172a', margin: '0 0 4px 0' }}>
//                         Welcome to Finotero
//                     </h2>
//                     <p style={{ fontSize: '13px', color: '#64748b', margin: 0 }}>
//                         Sign in to your credit operations workspace
//                     </p>
//                 </div>

//                 {/* Login Form */}
//                 <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
//                     <div>
//                         <label style={{
//                             display: 'block',
//                             fontSize: '11px',
//                             fontWeight: 600,
//                             color: '#475569',
//                             textTransform: 'uppercase',
//                             letterSpacing: '0.5px',
//                             marginBottom: '6px'
//                         }}>
//                             Email Address
//                         </label>
//                         <input
//                             type="email"
//                             value={email}
//                             onChange={(e) => setEmail(e.target.value)}
//                             required
//                             style={{
//                                 width: '100%',
//                                 padding: '10px 12px',
//                                 fontSize: '14px',
//                                 backgroundColor: '#f8fafc',
//                                 border: '1px solid #cbd5e1',
//                                 borderRadius: '8px',
//                                 outline: 'none',
//                                 boxSizing: 'border-box'
//                             }}
//                         />
//                     </div>

//                     <div>
//                         <label style={{
//                             display: 'block',
//                             fontSize: '11px',
//                             fontWeight: 600,
//                             color: '#475569',
//                             textTransform: 'uppercase',
//                             letterSpacing: '0.5px',
//                             marginBottom: '6px'
//                         }}>
//                             Role View
//                         </label>
//                         <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
//                             <button
//                                 type="button"
//                                 onClick={() => setRole('admin')}
//                                 style={{
//                                     padding: '8px 12px',
//                                     fontSize: '12px',
//                                     fontWeight: 600,
//                                     borderRadius: '6px',
//                                     border: role === 'admin' ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
//                                     backgroundColor: role === 'admin' ? '#f0f7ff' : '#ffffff',
//                                     color: role === 'admin' ? '#0369a1' : '#475569',
//                                     cursor: 'pointer'
//                                 }}
//                             >
//                                 Admin / Manager
//                             </button>
//                             <button
//                                 type="button"
//                                 onClick={() => setRole('agent')}
//                                 style={{
//                                     padding: '8px 12px',
//                                     fontSize: '12px',
//                                     fontWeight: 600,
//                                     borderRadius: '6px',
//                                     border: role === 'agent' ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
//                                     backgroundColor: role === 'agent' ? '#f0f7ff' : '#ffffff',
//                                     color: role === 'agent' ? '#0369a1' : '#475569',
//                                     cursor: 'pointer'
//                                 }}
//                             >
//                                 Credit Agent
//                             </button>
//                         </div>
//                     </div>

//                     <button
//                         type="submit"
//                         style={{
//                             marginTop: '8px',
//                             padding: '12px',
//                             backgroundColor: '#0284c7',
//                             color: '#ffffff',
//                             fontWeight: 600,
//                             fontSize: '14px',
//                             border: 'none',
//                             borderRadius: '8px',
//                             cursor: 'pointer',
//                             boxShadow: '0 2px 4px rgba(2, 132, 199, 0.2)'
//                         }}
//                     >
//                         Access Dashboard
//                     </button>
//                 </form>
//             </div>
//         </div>
//     );
// };

// export default Login;