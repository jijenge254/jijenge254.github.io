import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Bell, Menu, User, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getPortalPathForRole } from '../../shared/domain';

export function Header() {
  const { user, unreadCount, notifications, markNotificationRead } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const navigate = useNavigate();
  const portalPath = user ? getPortalPathForRole(user.activeRole) : '/auth/sign-in';

  const navLinks = [
    { to: '/marketplace', label: 'Materials' },
    { to: '/professionals', label: 'Professionals' },
    { to: '/equipment', label: 'Equipment' },
    { to: '/jobs', label: 'Jobs' },
    { to: '/projects', label: 'Projects' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E2E6E0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Mark & Wordmark (single line, no subtitle clutter) */}
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 text-[#202B28] font-display font-bold text-lg tracking-tight whitespace-nowrap shrink-0"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect x="2" y="2" width="9" height="9" stroke="#245A45" strokeWidth="2.2" />
            <rect x="13" y="2" width="9" height="9" fill="#245A45" />
            <rect x="2" y="13" width="9" height="9" fill="#E97936" />
            <rect x="13" y="13" width="9" height="9" stroke="#202B28" strokeWidth="2.2" />
          </svg>
          <span>Jijenge</span>
        </Link>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="hidden lg:flex items-center gap-6" aria-label="Primary">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `text-sm font-medium whitespace-nowrap shrink-0 transition-colors hover:text-[#245A45] ${
                isActive ? 'text-[#245A45] underline underline-offset-8 decoration-2' : 'text-[#202B28]/80'
              }`
            }
          >
            Explore
          </NavLink>
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `text-sm font-medium whitespace-nowrap shrink-0 transition-colors hover:text-[#245A45] ${
                  isActive ? 'text-[#245A45] underline underline-offset-8 decoration-2' : 'text-[#202B28]/80'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          {user?.roles.includes('admin') && (
            <NavLink
              to="/jijenge/admin"
              className={({ isActive }) =>
                `text-sm font-semibold whitespace-nowrap shrink-0 transition-colors hover:text-[#245A45] ${
                  isActive ? 'text-[#245A45] underline underline-offset-8 decoration-2' : 'text-[#245A45]'
                }`
              }
            >
              Admin
            </NavLink>
          )}
        </nav>

        {/* Zone 3: Sign In / Account + Single Primary CTA */}
        <div className="hidden lg:flex items-center gap-4 shrink-0">
          {user && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative p-2 text-[#202B28]/80 hover:text-[#245A45] transition-colors rounded-md focus-visible:outline-2 focus-visible:outline-[#245A45]"
                aria-label={`Notifications (${unreadCount} unread)`}
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 bg-[#E97936] text-white text-[10px] font-mono font-semibold rounded-sm flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-[#D7DDD5] shadow-lg rounded-md p-3 z-50">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#E2E6E0]">
                    <span className="text-xs font-semibold text-[#202B28]">Notifications</span>
                    <Link
                      to={portalPath}
                      onClick={() => setNotifOpen(false)}
                      className="text-xs font-medium text-[#245A45] hover:underline"
                    >
                      Open Portal
                    </Link>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-[#202B28]/60 py-4 text-center">No notifications yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {notifications.slice(0, 5).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={async () => {
                            if (!n.read) await markNotificationRead(n.id);
                            setNotifOpen(false);
                            navigate(n.linkTo);
                          }}
                          className={`w-full text-left p-2 rounded-sm border transition-colors ${
                            n.read ? 'bg-white border-[#E2E6E0]' : 'bg-[#F2F4F1] border-[#245A45]/30'
                          }`}
                        >
                          <div className="text-xs font-semibold text-[#202B28]">{n.title}</div>
                          <div className="text-[11px] text-[#202B28]/70 mt-0.5 line-clamp-2">{n.body}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {user ? (
            <Link
              to={portalPath}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#202B28] hover:text-[#245A45] whitespace-nowrap shrink-0"
            >
              <User className="w-4 h-4 text-[#245A45]" />
              <span className="max-w-[140px] truncate">My Portal</span>
            </Link>
          ) : (
            <Link
              to="/auth/sign-in"
              className="text-sm font-medium text-[#202B28] hover:text-[#245A45] whitespace-nowrap shrink-0"
            >
              Sign In
            </Link>
          )}

          <Link
            to="/projects?new=1"
            className="px-4 py-2 bg-[#E97936] hover:bg-[#D46726] text-white text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            Start a Project
          </Link>
        </div>

        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="lg:hidden p-2.5 text-[#202B28] hover:bg-[#F2F4F1] rounded-md"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#E2E6E0] bg-white px-4 py-4 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <Link
              to="/marketplace"
              onClick={() => setMobileOpen(false)}
              className="px-3 py-2.5 text-sm font-medium text-[#202B28] bg-[#F2F4F1] rounded-md"
            >
              Materials
            </Link>
            <Link
              to="/professionals"
              onClick={() => setMobileOpen(false)}
              className="px-3 py-2.5 text-sm font-medium text-[#202B28] bg-[#F2F4F1] rounded-md"
            >
              Professionals
            </Link>
            <Link
              to="/equipment"
              onClick={() => setMobileOpen(false)}
              className="px-3 py-2.5 text-sm font-medium text-[#202B28] bg-[#F2F4F1] rounded-md"
            >
              Equipment
            </Link>
            <Link
              to="/jobs"
              onClick={() => setMobileOpen(false)}
              className="px-3 py-2.5 text-sm font-medium text-[#202B28] bg-[#F2F4F1] rounded-md"
            >
              Jobs
            </Link>
            <Link
              to="/quotes"
              onClick={() => setMobileOpen(false)}
              className="px-3 py-2.5 text-sm font-medium text-[#202B28] bg-[#F2F4F1] rounded-md"
            >
              Quotes & RFQ
            </Link>
            <Link
              to="/projects"
              onClick={() => setMobileOpen(false)}
              className="px-3 py-2.5 text-sm font-medium text-[#202B28] bg-[#F2F4F1] rounded-md"
            >
              Projects
            </Link>
          </div>

          <div className="pt-3 border-t border-[#E2E6E0] flex items-center justify-between gap-3">
            <Link
              to={portalPath}
              onClick={() => setMobileOpen(false)}
              className="px-4 py-2.5 text-sm font-medium text-[#202B28] border border-[#D7DDD5] rounded-md flex-1 text-center"
            >
              {user ? 'Open Portal' : 'Sign In'}
            </Link>
            <Link
              to="/projects?new=1"
              onClick={() => setMobileOpen(false)}
              className="px-4 py-2.5 text-sm font-semibold text-white bg-[#E97936] rounded-md flex-1 text-center"
            >
              Start a Project
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
