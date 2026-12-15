import React from 'react';
import {
  ShieldCheck,
  ChevronDown,
  User,
  Eye,
  Check,
  Settings,
  Users,
  LogOut,
  LogIn,
  UserPlus,
  ArrowLeft,
  Sun,
  Moon,
} from 'lucide-react';
import { UserAvatar } from '../common/UserAvatar';
import { VIEW_AS_USER_TYPES } from '../../constants/vault';
import { formatUserTypeLabel, isAdminUser, userDisplayName } from '../../utils/vaultHelpers';

export function Header({
  isWorkspace,
  isHome,
  currentUser,
  navigate,
  requireAuth,
  scrollToRoadmap,
  openWorkspace,
  accountMenuOpen,
  setAccountMenuOpen,
  viewAsMenuOpen,
  setViewAsMenuOpen,
  dismissAccountMenu,
  onAccountMenuAction,
  openAccount,
  effectiveUserType,
  handleViewAsSelect,
  setShowLogoutConfirm,
  setEmailInput,
  colorTheme,
  toggleColorTheme,
}) {
  return (
    <header className={`main-header ${isWorkspace ? 'gdrive-header' : ''}`}>
      <div className="header-container">
        <div
          className="logo-wrapper"
          style={{ cursor: 'pointer' }}
          onClick={() => navigate(currentUser ? '/workspace' : '/')}
        >
          <div className="logo">
            <ShieldCheck className="logo-icon" />
            <span className="logo-text">Edu<span>Vault</span></span>
          </div>
          <span className="logo-caption">By PersonAI</span>
        </div>

        {isHome && (
          <nav className="nav-links">
            <a href="#concept" className="active">Home</a>
            <a
              href="#workspace"
              onClick={(e) => {
                e.preventDefault();
                if (!requireAuth()) return;
                document.getElementById('workspace')?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              Interactive Demo
            </a>
            <a
              href="#roadmap"
              onClick={(e) => {
                e.preventDefault();
                scrollToRoadmap();
              }}
            >
              Features
            </a>
            <a
              href="/workspace"
              onClick={(e) => {
                e.preventDefault();
                openWorkspace();
              }}
            >
              Workspace
            </a>
          </nav>
        )}

        <div className="header-actions">
          {currentUser ? (
            <div className="user-profile-header">
              <div
                className={`user-account-menu${accountMenuOpen ? ' is-open' : ''}`}
                onMouseEnter={() => setAccountMenuOpen(true)}
                onMouseLeave={() => {
                  setAccountMenuOpen(false);
                  setViewAsMenuOpen(false);
                }}
              >
                <button
                  type="button"
                  className="btn btn-secondary user-account-trigger"
                  aria-haspopup="menu"
                  aria-expanded={accountMenuOpen}
                  aria-label="Account menu"
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') dismissAccountMenu();
                    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setAccountMenuOpen(true);
                    }
                  }}
                >
                  <UserAvatar user={currentUser} size={16} />
                  <span>{userDisplayName(currentUser)}</span>
                  <ChevronDown size={16} className="user-account-chevron" aria-hidden="true" />
                </button>
                {accountMenuOpen ? (
                  <div className="user-account-dropdown" role="menu">
                    <button type="button" className="dropdown-item" role="menuitem" onClick={onAccountMenuAction(openAccount)}>
                      <User size={16} />
                      <span>Account</span>
                    </button>
                    {isAdminUser(currentUser) && (
                      <div className={`user-account-submenu-wrap${viewAsMenuOpen ? ' is-open' : ''}`}>
                        <button
                          type="button"
                          className="dropdown-item user-view-as-trigger"
                          role="menuitem"
                          aria-haspopup="menu"
                          aria-expanded={viewAsMenuOpen}
                          onClick={(e) => {
                            e.stopPropagation();
                            setViewAsMenuOpen((open) => !open);
                          }}
                        >
                          <Eye size={16} />
                          <span>View as</span>
                          <ChevronDown size={14} className="user-view-as-chevron" aria-hidden="true" />
                        </button>
                        <div className="user-account-submenu" role="menu" aria-label="View as role">
                          {VIEW_AS_USER_TYPES.map((typeKey) => {
                            const isActive = effectiveUserType === typeKey;
                            return (
                              <button
                                key={typeKey}
                                type="button"
                                className={`dropdown-item user-view-as-option${isActive ? ' active' : ''}`}
                                role="menuitem"
                                onClick={onAccountMenuAction(() => handleViewAsSelect(typeKey))}
                              >
                                {isActive ? <Check size={16} /> : <span className="user-view-as-option-spacer" aria-hidden="true" />}
                                <span>{formatUserTypeLabel(typeKey)}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    <button
                      type="button"
                      className="dropdown-item"
                      role="menuitem"
                      onClick={onAccountMenuAction(() => navigate('/account'))}
                    >
                      <Settings size={16} />
                      <span>Settings</span>
                    </button>
                    {isAdminUser(currentUser) && (
                      <button
                        type="button"
                        className="dropdown-item"
                        role="menuitem"
                        onClick={onAccountMenuAction(() => navigate('/admin/users'))}
                      >
                        <Users size={16} />
                        <span>User management</span>
                      </button>
                    )}
                    <div className="dropdown-divider" role="separator" />
                    <button
                      type="button"
                      className="dropdown-item user-account-signout"
                      role="menuitem"
                      onClick={onAccountMenuAction(() => setShowLogoutConfirm(true))}
                    >
                      <LogOut size={16} />
                      <span>Sign out</span>
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          ) : (
            <>
              {(isHome || isWorkspace) ? (
                <>
                  <button className="btn btn-secondary" onClick={() => { setEmailInput('arabisvi@gmail.com'); navigate('/login'); }}>
                    <LogIn size={16} />
                    <span>Log In</span>
                  </button>
                  <button className="btn btn-primary" onClick={() => navigate('/signup')}>
                    <UserPlus size={16} />
                    <span>Sign Up</span>
                  </button>
                </>
              ) : (
                <button className="btn btn-secondary" onClick={() => navigate('/')}>
                  <ArrowLeft size={16} />
                  <span>Back to Home</span>
                </button>
              )}
            </>
          )}
          <button
            type="button"
            className="btn btn-secondary theme-toggle-btn"
            onClick={toggleColorTheme}
            aria-label={colorTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={colorTheme === 'dark' ? 'Light mode' : 'Dark mode'}
          >
            {colorTheme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </div>
    </header>
  );
}
