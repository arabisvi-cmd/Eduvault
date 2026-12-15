import React from 'react';
import { ArrowLeft, UploadCloud, Pencil, Users, Lock, Trash2 } from 'lucide-react';
import { UserAvatar } from '../common/UserAvatar';
import { formatUserTypeLabel, userDisplayName } from '../../utils/vaultHelpers';

export function AccountView({
  currentUser,
  effectiveUserType,
  navigate,
  accountNotice,
  accountError,
  showDeleteAccountConfirm,
  showChangePasswordModal,
  avatarInputRef,
  handleAvatarPick,
  accountBusy,
  isEditingAccountName,
  setIsEditingAccountName,
  accountNameInput,
  setAccountNameInput,
  setAccountError,
  handleSaveName,
  openChangePasswordModal,
  setDeleteAccountPassword,
  setShowDeleteAccountConfirm,
}) {
  return (
    <section className="account-section">
      <div className="container account-page">
        <div className="account-page-header">
          <div className="account-page-title-row">
            <h1 className="account-page-title">Your account</h1>
            <button
              type="button"
              className="btn btn-secondary btn-sm account-back-btn"
              onClick={() => navigate('/workspace')}
            >
              <ArrowLeft size={16} />
              <span>Back to workspace</span>
            </button>
          </div>
          <p className="account-page-subtitle">Manage your profile and sign-in details.</p>
        </div>

        {accountNotice ? <p className="account-notice" role="status">{accountNotice}</p> : null}
        {accountError && !showDeleteAccountConfirm && !showChangePasswordModal ? (
          <p className="auth-error account-page-alert" role="alert">{accountError}</p>
        ) : null}

        <div className="account-card">
          <h2>Profile</h2>
          <div className="account-avatar-block">
            <div className="account-avatar-preview" aria-hidden="true">
              <UserAvatar user={currentUser} size={40} className="account-avatar-lg" />
            </div>
            <div className="account-avatar-actions">
              <p className="account-avatar-hint">Upload a profile photo (JPEG, PNG, WebP, or GIF, max 400KB).</p>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="account-avatar-input"
                onChange={handleAvatarPick}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={accountBusy}
                onClick={() => avatarInputRef.current?.click()}
              >
                <UploadCloud size={16} />
                <span>{accountBusy ? 'Uploading…' : 'Upload photo'}</span>
              </button>
            </div>
          </div>
          <dl className="account-details">
            <div className="account-detail-row account-detail-row-name">
              <dt>Name</dt>
              <dd>
                {!isEditingAccountName ? (
                  <div className="account-name-display">
                    <span>{currentUser.full_name || userDisplayName(currentUser)}</span>
                    <button
                      type="button"
                      className="account-name-edit-btn"
                      aria-label="Edit name"
                      onClick={() => {
                        setAccountNameInput(currentUser.full_name || userDisplayName(currentUser));
                        setAccountError('');
                        setIsEditingAccountName(true);
                      }}
                    >
                      <Pencil size={16} />
                    </button>
                  </div>
                ) : (
                  <form className="account-name-edit-form" onSubmit={handleSaveName}>
                    <div className="input-wrapper account-name-input-wrap">
                      <Users size={16} />
                      <input
                        id="account-name"
                        type="text"
                        value={accountNameInput}
                        onChange={(e) => setAccountNameInput(e.target.value)}
                        placeholder="Your full name"
                        required
                        autoFocus
                      />
                    </div>
                    <div className="account-name-edit-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={accountBusy}
                        onClick={() => {
                          setAccountNameInput(currentUser.full_name || userDisplayName(currentUser));
                          setIsEditingAccountName(false);
                        }}
                      >
                        Cancel
                      </button>
                      <button type="submit" className="btn btn-primary btn-sm" disabled={accountBusy}>
                        {accountBusy ? 'Saving…' : 'Save'}
                      </button>
                    </div>
                  </form>
                )}
              </dd>
            </div>
            <div className="account-detail-row">
              <dt>Email</dt>
              <dd>{currentUser.email}</dd>
            </div>
            <div className="account-detail-row">
              <dt>User type</dt>
              <dd>{formatUserTypeLabel(currentUser.user_type)}</dd>
            </div>
          </dl>
        </div>

        <div className="account-card">
          <h2>Security</h2>
          <p className="account-security-text">Update the password you use to sign in.</p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={openChangePasswordModal}
          >
            <Lock size={16} />
            <span>Change password</span>
          </button>
        </div>

        {effectiveUserType === 'admin' && (
          <div className="account-card account-card-danger">
            <h2>Delete account</h2>
            <p className="account-danger-text">
              Permanently remove your account and sign-in from EduVault. This cannot be undone.
            </p>
            <button
              type="button"
              className="btn btn-secondary account-delete-btn"
              onClick={() => {
                setAccountError('');
                setDeleteAccountPassword('');
                setShowDeleteAccountConfirm(true);
              }}
            >
              <Trash2 size={16} />
              <span>Delete account</span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
