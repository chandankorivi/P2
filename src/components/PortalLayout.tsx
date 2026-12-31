import React, { useState } from 'react';
import { NavLink, useNavigate, Outlet, Link } from 'react-router-dom';
import {
  Sprout,
  LayoutDashboard,
  User,
  Wheat,
  Search,
  BarChart3,
  ArrowLeftRight,
  MessageSquare,
  Bookmark,
  LogOut,
  Menu,
  X,
  Building2,
  ClipboardList,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { formatLocation } from '../lib/constants';
import { LanguageSwitcher } from './UI';
import { AiAssistant } from './AiAssistant';
import { NotificationBell } from './NotificationBell';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
}

export function PortalLayout() {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!user) return null;

  const isFarmer = user.role === 'farmer';

  const navItems: NavItem[] = isFarmer
    ? [
        { to: '/farmer/dashboard', label: t.navDashboard, icon: <LayoutDashboard className="h-5 w-5" /> },
        { to: '/farmer/profile', label: t.navProfile, icon: <User className="h-5 w-5" /> },
        { to: '/farmer/crops', label: t.navCrops, icon: <Wheat className="h-5 w-5" /> },
        { to: '/farmer/find-buyers', label: t.navFindBuyers, icon: <Search className="h-5 w-5" /> },
        { to: '/farmer/market-prices', label: t.navMarketPrices, icon: <BarChart3 className="h-5 w-5" /> },
        { to: '/farmer/requests', label: t.navRequests, icon: <ArrowLeftRight className="h-5 w-5" /> },
        { to: '/farmer/messages', label: t.navMessages, icon: <MessageSquare className="h-5 w-5" /> },
        { to: '/farmer/saved', label: t.navSaved, icon: <Bookmark className="h-5 w-5" /> },
      ]
    : [
        { to: '/buyer/dashboard', label: t.navDashboard, icon: <LayoutDashboard className="h-5 w-5" /> },
        { to: '/buyer/profile', label: t.navCompanyProfile, icon: <Building2 className="h-5 w-5" /> },
        { to: '/buyer/find-farmers', label: t.navFindFarmers, icon: <Users className="h-5 w-5" /> },
        { to: '/buyer/requirements', label: t.navRequirements, icon: <ClipboardList className="h-5 w-5" /> },
        { to: '/buyer/market-prices', label: t.navMarketPrices, icon: <BarChart3 className="h-5 w-5" /> },
        { to: '/buyer/requests', label: t.navRequests, icon: <ArrowLeftRight className="h-5 w-5" /> },
        { to: '/buyer/messages', label: t.navMessages, icon: <MessageSquare className="h-5 w-5" /> },
        { to: '/buyer/saved', label: t.navSavedFarmers, icon: <Bookmark className="h-5 w-5" /> },
      ];

  const quickNav = navItems.filter((_, idx) => [0, 2, 3, 4, 5].includes(idx));

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const displayName = isFarmer ? user.fullName : user.companyName || user.fullName;

  return (
    <div className="min-h-screen bg-[#f4f8f4] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-white border-r border-emerald-100">
        <div className="px-5 py-5 border-b border-emerald-100">
          <Link to={navItems[0].to} className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-green-800 text-white flex items-center justify-center shadow-sm">
              <Sprout className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-green-950 leading-tight">
                Farm Market Connect
              </p>
              <p className="text-[11px] font-medium text-green-700">
                {isFarmer ? t.farmerPortal : t.buyerPortal}
              </p>
            </div>
          </Link>
        </div>

        {/* Sidebar Language Selector & Live Alerts */}
        <div className="px-3 pt-3 pb-1 space-y-2">
          <NotificationBell placement="sidebar" />
          <div>
            <div className="flex items-center justify-between gap-2 px-1 mb-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {t.language}
              </span>
            </div>
            <div className="[&>div]:w-full [&_select]:w-full">
              <LanguageSwitcher />
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-green-800 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-green-50 hover:text-green-900'
                }`
              }
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-emerald-100 bg-green-50/40">
          <div className="mb-3">
            <p className="text-sm font-semibold text-slate-900 truncate">{displayName}</p>
            <p className="text-xs text-slate-500 truncate">{formatLocation(user.location)}</p>
            {user.isSample && (
              <span className="mt-1 inline-block rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-semibold">
                {t.demoAccount}
              </span>
            )}
          </div>
          <button onClick={handleLogout} className="btn-secondary w-full !py-2 text-sm">
            <LogOut className="h-4 w-4" />
            {t.signOut}
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-2 bg-white border-b border-emerald-100 px-4 py-3">
        <Link to={navItems[0].to} className="flex items-center gap-2 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-green-800 text-white flex items-center justify-center shrink-0">
            <Sprout className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-green-950 leading-tight truncate">
              Farm Market Connect
            </p>
            <p className="text-[11px] text-green-700 truncate">
              {isFarmer ? t.farmerPortal : t.buyerPortal}
            </p>
          </div>
        </Link>
        <div className="flex items-center gap-2 shrink-0">
          <NotificationBell placement="header" />
          <LanguageSwitcher compact />
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-xl p-2 text-slate-700 hover:bg-green-50"
            aria-label="Open menu"
          >
            <Menu className="h-6 w-6" />
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-72 max-w-[85%] bg-white h-full flex flex-col shadow-xl">
            <div className="flex items-center justify-between px-4 py-4 border-b border-emerald-100">
              <div className="flex items-center gap-2">
                <Sprout className="h-5 w-5 text-green-800" />
                <span className="font-bold text-green-950">{t.menu}</span>
              </div>
              <button
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="px-4 py-3 bg-green-50/70 border-b border-emerald-100 space-y-2">
              <div>
                <p className="text-sm font-semibold text-slate-900 truncate">{displayName}</p>
                <p className="text-xs text-slate-600 truncate">{formatLocation(user.location)}</p>
              </div>
              <div className="[&>div]:w-full [&_select]:w-full">
                <LanguageSwitcher />
              </div>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium ${
                      isActive ? 'bg-green-800 text-white' : 'text-slate-700 hover:bg-green-50'
                    }`
                  }
                >
                  {item.icon}
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </nav>
            <div className="p-4 border-t border-emerald-100">
              <button onClick={handleLogout} className="btn-secondary w-full">
                <LogOut className="h-4 w-4" />
                {t.signOut}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 min-w-0 pb-20 lg:pb-10">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
          <Outlet />
        </div>
      </main>

      {/* Mobile Bottom Quick Nav */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-emerald-100 grid grid-cols-5 px-1 py-1">
        {quickNav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center rounded-lg py-1.5 text-[10px] font-medium ${
                isActive ? 'text-green-800 bg-green-50' : 'text-slate-500'
              }`
            }
          >
            {item.icon}
            <span className="mt-0.5 truncate max-w-[64px]">
              {item.label.replace('My ', '').replace('Find ', '')}
            </span>
          </NavLink>
        ))}
      </nav>

      {/* AI Assistant floating widget */}
      <AiAssistant />
    </div>
  );
}
