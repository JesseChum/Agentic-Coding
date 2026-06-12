import { NavLink, Outlet } from 'react-router-dom';

const navItems = [
  { to: '/',             label: 'Dashboard',      icon: '◈', end: true },
  { to: '/transactions', label: 'Transactions',   icon: '⇄' },
  { to: '/impulse-guard',label: 'Impulse Guard',  icon: '🛡' },
  { to: '/regret',       label: 'Regret Meter',   icon: '★' },
  { to: '/subscriptions',label: 'Subscriptions',  icon: '↻' },
  { to: '/insights',     label: 'Insights',       icon: '◎' },
  { to: '/settings',     label: 'Settings',       icon: '⚙' },
];

export default function Layout() {
  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <nav
        className="w-56 shrink-0 bg-slate-900/80 border-r border-slate-700/50 flex flex-col py-6 px-3"
        data-testid="sidebar"
      >
        <div className="mb-8 px-3">
          <h1 className="text-lg font-bold text-indigo-400 tracking-tight">ClearSpend</h1>
          <p className="text-xs text-slate-500 mt-0.5">Finance Tracker</p>
        </div>

        <ul className="space-y-0.5 flex-1">
          {navItems.map(({ to, label, icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-700/50'
                  }`
                }
                data-testid={`nav-${label.toLowerCase().replace(/\s+/g, '-')}`}
              >
                <span className="text-base w-5 text-center">{icon}</span>
                {label}
              </NavLink>
            </li>
          ))}
        </ul>

        <div className="px-3 pt-4 border-t border-slate-700/50">
          <p className="text-xs text-slate-600">v1.0.0</p>
        </div>
      </nav>

      {/* Main content */}
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
