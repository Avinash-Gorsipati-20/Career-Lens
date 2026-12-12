import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  Cpu,
  History,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  X
} from 'lucide-react';
import { AdminSection, FeedbackItem } from '../../types/admin';

interface AdminLayoutProps {
  activeSection: AdminSection;
  onSelectSection: (section: AdminSection) => void;
  adminEmail: string;
  adminName: string;
  adminRole: 'super_admin' | 'admin' | null;
  globalSearch: string;
  onGlobalSearchChange: (value: string) => void;
  alerts: FeedbackItem[];
  onInspectFeedback: (feedback: FeedbackItem) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: AdminSection; label: string; icon: React.ReactNode }> = [
  { id: 'overview', label: 'Overview', icon: <LayoutDashboard size={17} /> },
  { id: 'users', label: 'Users', icon: <Users size={17} /> },
  { id: 'feedback', label: 'Feedback', icon: <MessageSquare size={17} /> },
  { id: 'analytics', label: 'Analytics', icon: <BarChart3 size={17} /> },
  { id: 'feature-usage', label: 'Feature Usage', icon: <Cpu size={17} /> },
  { id: 'announcements', label: 'Announcements', icon: <Megaphone size={17} /> },
  { id: 'activity-logs', label: 'Activity Logs', icon: <History size={17} /> },
  { id: 'settings', label: 'Settings', icon: <Settings size={17} /> }
];

const SECTION_TITLES: Record<AdminSection, string> = {
  overview: 'Executive Overview',
  users: 'User Management',
  feedback: 'Feedback Inbox & Insights',
  analytics: 'Platform Analytics',
  'feature-usage': 'Feature Usage Analytics',
  announcements: 'Announcements & Notifications',
  'activity-logs': 'Admin Activity Audit Logs',
  settings: 'Admin & Security Settings'
};

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  activeSection,
  onSelectSection,
  adminEmail,
  adminName,
  adminRole,
  globalSearch,
  onGlobalSearchChange,
  alerts,
  onInspectFeedback,
  onLogout,
  children
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);

  const todayLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  const handleNavClick = (id: AdminSection) => {
    onSelectSection(id);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between bg-[#090e1c] border-r border-slate-800/80">
      <div className="space-y-6 p-3.5">
        {/* Brand */}
        <div className="flex items-center justify-between gap-2 px-1.5 pt-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-gradient-to-tr from-blue-600 to-cyan-500 text-white shadow-lg shadow-blue-600/25 shrink-0">
              <Sparkles size={18} />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-white tracking-tight truncate">CareerLens</p>
                <p className="text-[10px] font-mono uppercase text-blue-400">Admin Console</p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCollapsed(prev => !prev)}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
          >
            <X size={17} />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1">
          {!collapsed && (
            <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">
              Control Center
            </p>
          )}
          {NAV_ITEMS.map(item => {
            const isActive = activeSection === item.id;
            const showBadge = item.id === 'feedback' && alerts.length > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-lg shadow-blue-600/20'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="shrink-0">{item.icon}</span>
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!collapsed && showBadge && (
                  <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-rose-500 text-white">
                    {alerts.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Logout */}
      <div className="p-3.5 border-t border-slate-800/80 space-y-2">
        {!collapsed && (
          <div className="px-3 py-2 rounded-xl bg-[#0d1527] border border-slate-800/80 flex items-center gap-2 text-[11px] text-slate-400">
            <ShieldCheck size={14} className="text-emerald-400 shrink-0" />
            <span className="truncate">{adminRole === 'super_admin' ? 'Super Admin' : 'Verified Admin'}</span>
          </div>
        )}
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-rose-300 hover:text-white hover:bg-rose-500/15 border border-transparent hover:border-rose-500/30 transition-all"
          title="Logout"
        >
          <LogOut size={16} className="shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#060a14] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className={`hidden lg:block shrink-0 transition-all duration-200 ${collapsed ? 'w-[72px]' : 'w-64'}`}>
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileOpen(false)} />
          <div className="relative w-64 max-w-[85vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 bg-[#080d1a]/90 backdrop-blur-md border-b border-slate-800/80 px-4 sm:px-6 py-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 rounded-xl bg-[#0d1527] border border-slate-800 text-slate-300"
                aria-label="Open menu"
              >
                <Menu size={18} />
              </button>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-extrabold text-white truncate">
                  {SECTION_TITLES[activeSection]}
                </h1>
                <p className="text-[11px] text-slate-500 hidden sm:block">{todayLabel}</p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3">
              {/* Quick Search */}
              <div className="relative hidden md:block w-64">
                <Search size={14} className="absolute left-3 top-2.5 text-slate-500" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={e => onGlobalSearchChange(e.target.value)}
                  placeholder="Quick search users or feedback..."
                  className="w-full bg-[#0d1527] border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>

              {/* Alerts Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAlertsOpen(prev => !prev)}
                  className="relative p-2.5 rounded-xl bg-[#0d1527] hover:bg-slate-800 border border-slate-800 text-slate-300"
                  aria-label="Admin notifications"
                >
                  <Bell size={16} />
                  {alerts.length > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-[10px] font-bold text-white flex items-center justify-center">
                      {alerts.length > 9 ? '9+' : alerts.length}
                    </span>
                  )}
                </button>

                {alertsOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-[#0b1222] border border-slate-800 rounded-2xl shadow-2xl p-3 space-y-2 z-50">
                    <div className="flex items-center justify-between px-1 pb-2 border-b border-slate-800">
                      <span className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Activity size={13} className="text-blue-400" /> Actionable Alerts
                      </span>
                      <button
                        type="button"
                        onClick={() => setAlertsOpen(false)}
                        className="text-slate-400 hover:text-white"
                      >
                        <X size={14} />
                      </button>
                    </div>
                    {alerts.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-500">All caught up! No pending alerts.</p>
                    ) : (
                      <div className="max-h-64 overflow-y-auto space-y-1.5">
                        {alerts.slice(0, 6).map(item => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setAlertsOpen(false);
                              onInspectFeedback(item);
                            }}
                            className="w-full text-left p-2.5 rounded-xl bg-[#070b14] hover:bg-slate-900 border border-slate-800/80 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                  item.rating <= 2
                                    ? 'bg-rose-500/20 text-rose-300'
                                    : 'bg-blue-500/20 text-blue-300'
                                }`}
                              >
                                {item.rating}★ • {item.status}
                              </span>
                              <span className="text-[10px] text-slate-500">
                                {new Date(item.createdAt).toLocaleDateString()}
                              </span>
                            </div>
                            <p className="text-xs font-semibold text-white truncate">{item.title}</p>
                            <p className="text-[11px] text-slate-400 truncate">From {item.userName}</p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Admin Profile Pill */}
              <div className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-xl bg-[#0d1527] border border-slate-800">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-blue-600 to-cyan-500 flex items-center justify-center text-xs font-bold text-white">
                  {(adminName || adminEmail || 'A')[0].toUpperCase()}
                </div>
                <div className="hidden sm:block text-left">
                  <p className="text-xs font-bold text-white leading-tight truncate max-w-[130px]">
                    {adminName || 'Administrator'}
                  </p>
                  <p className="text-[10px] text-slate-400 truncate max-w-[130px]">{adminEmail}</p>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-6">
          {children}
        </main>
      </div>
    </div>
  );
};
