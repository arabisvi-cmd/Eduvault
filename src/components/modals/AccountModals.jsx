import React from 'react';
import { X, Lock } from 'lucide-react';

export function AccountModals({
  showChangePasswordModal,
  setShowChangePasswordModal,
  handleChangePassword,
  pwdModalError,
  pwdCurrent,
  setPwdCurrent,
  pwdNew,
  setPwdNew,
  pwdConfirm,
  setPwdConfirm,
  accountBusy,
  showDeleteAccountConfirm,
  setShowDeleteAccountConfirm,
  accountError,
  handleDeleteAccount,
  deleteAccountPassword,
  setDeleteAccountPassword,
  showLogoutConfirm,
  setShowLogoutConfirm,
  handleLogout,
}) {
  return (
    <>
      {showChangePasswordModal && (
        <div
          className="logout-confirm-overlay"
          onClick={() => setShowChangePasswordModal(false)}
          role="presentation"
        >
          <div
            className="logout-confirm-dialog account-password-dialog"
            role="dialog"
            aria-labelledby="change-password-title"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="logout-confirm-close"
              onClick={() => setShowChangePasswordModal(false)}
              aria-label="Close"
            >
              <X size={18} />
            </button>
            <h2 id="change-password-title">Change password</h2>
            <form className="account-password-form auth-form" onSubmit={handleChangePassword}>
              {pwdModalError ? <p className="auth-error" role="alert">{pwdModalError}</p> : null}
              <div className="form-group">
                <label htmlFor="pwd-modal-current">Current password</label>
                <div className="input-wrapper">
                  <Lock size={16} />
                  <input
                    id="pwd-modal-current"
                    type="password"
                    autoComplete="current-password"
                    value={pwdCurrent}
                    onChange={(e) => setPwdCurrent(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="pwd-modal-new">New password</label>
                <div className="input-wrapper">
                  <Lock size={16} />
                  <input
                    id="pwd-modal-new"
                    type="password"
                    autoComplete="new-password"
                    value={pwdNew}
                    onChange={(e) => setPwdNew(e.target.value)}
                    required
                    minLength={8}
                  />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="pwd-modal-confirm">Re-enter new password</label>
                <div className="input-wrapper">
                  <Lock size={16} />
                  <input
                    id="pwd-modal-confirm"
                    type="password"
                    autoComplete="new-password"
                    value={pwdConfirm}
                    onChange={(e) => setPwdConfirm(e.target.value)}
                    required
                    minLength={8}
                  />
                </div>
              </div>
              <div className="logout-confirm-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowChangePasswordModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={accountBusy}>
                  {accountBusy ? 'Saving…' : 'Continue'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showDeleteAccountConfirm && (
        <div
          className="logout-confirm-overlay"
          onClick={() => setShowDeleteAccountConfirm(false)}
          role="presentation"
        >
          <div
            className="logout-confirm-dialog account-delete-dialog"
            role="dialog"
            aria-labelledby="delete-account-title"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="logout-confirm-close"
              onClick={() => setShowDeleteAccountConfirm(false)}
              aria-label="Close"
            >
              <X size={18} />
            </button>
            <h2 id="delete-account-title">Delete your account?</h2>
            <p className="account-delete-dialog-copy">
              This permanently deletes your account. Enter your password to continue.
            </p>
            {accountError ? <p className="auth-error" role="alert">{accountError}</p> : null}
            <form onSubmit={handleDeleteAccount} className="account-delete-form auth-form">
              <div className="form-group">
                <label htmlFor="delete-account-password">Password</label>
                <div className="input-wrapper">
                  <Lock size={16} />
                  <input
                    id="delete-account-password"
                    type="password"
                    autoComplete="current-password"
                    value={deleteAccountPassword}
                    onChange={(e) => setDeleteAccountPassword(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="logout-confirm-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowDeleteAccountConfirm(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary account-delete-btn" disabled={accountBusy}>
                  {accountBusy ? 'Deleting…' : 'Delete permanently'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showLogoutConfirm && (
        <div
          className="logout-confirm-overlay"
          onClick={() => setShowLogoutConfirm(false)}
          role="presentation"
        >
          <div
            className="logout-confirm-dialog"
            role="dialog"
            aria-labelledby="logout-confirm-title"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="logout-confirm-close"
              onClick={() => setShowLogoutConfirm(false)}
              aria-label="Close"
            >
              <X size={18} />
            </button>
            <h2 id="logout-confirm-title">Do you really want to sign out?</h2>
            <div className="logout-confirm-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowLogoutConfirm(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setShowLogoutConfirm(false);
                  handleLogout();
                }}
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
