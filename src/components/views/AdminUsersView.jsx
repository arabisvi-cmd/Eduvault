import React from 'react';
import { ArrowLeft, Pencil } from 'lucide-react';
import { Modal } from '../common/Modal';
import {
  ADMIN_USER_TYPE_OPTIONS,
  INSTITUTION_OPTIONS,
  ACL_CLASS_OPTIONS,
} from '../../constants/vault';
import { formatUserTypeLabel, formatClassFilterLabel } from '../../utils/vaultHelpers';

export function AdminUsersView({
  navigate,
  adminUserNotice,
  adminUsersError,
  handleCreateRosterUser,
  newUserName,
  setNewUserName,
  newUserEmail,
  setNewUserEmail,
  newUserType,
  setNewUserType,
  newUserInstitution,
  setNewUserInstitution,
  newUserClass,
  setNewUserClass,
  newUserDivision,
  setNewUserDivision,
  adminUserBusy,
  adminUsersLoading,
  adminUsers,
  openEditRosterUser,
  editingRosterUser,
  setEditingRosterUser,
  handleUpdateRosterUser,
  editUserName,
  setEditUserName,
  editUserEmail,
  setEditUserEmail,
  editUserType,
  setEditUserType,
  editUserInstitution,
  setEditUserInstitution,
  editUserClass,
  setEditUserClass,
  editUserDivision,
  setEditUserDivision,
}) {
  return (
    <>
      <section className="account-section">
        <div className="container account-page admin-users-page">
          <div className="account-page-header">
            <div className="account-page-title-row">
              <h1 className="account-page-title">User management</h1>
              <button
                type="button"
                className="btn btn-secondary btn-sm account-back-btn"
                onClick={() => navigate('/workspace')}
              >
                <ArrowLeft size={16} />
                <span>Back to workspace</span>
              </button>
            </div>
            <p className="account-page-subtitle">Add new users here.</p>
          </div>

          {adminUserNotice ? <p className="account-notice" role="status">{adminUserNotice}</p> : null}
          {adminUsersError ? <p className="auth-error account-page-alert" role="alert">{adminUsersError}</p> : null}

          <div className="account-card">
            <h2>Add user</h2>
            <form className="admin-user-form" onSubmit={handleCreateRosterUser}>
              <div className="admin-user-form-grid">
                <label className="form-group">
                  <span className="filter-select-small">Full name</span>
                  <input type="text" className="share-select" value={newUserName} onChange={(e) => setNewUserName(e.target.value)} />
                </label>
                <label className="form-group">
                  <span className="filter-select-small">Email</span>
                  <input type="email" className="share-select" value={newUserEmail} onChange={(e) => setNewUserEmail(e.target.value)} required />
                </label>
                <label className="form-group">
                  <span className="filter-select-small">User type</span>
                  <select className="share-select" value={newUserType} onChange={(e) => setNewUserType(e.target.value)}>
                    {ADMIN_USER_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </label>
                <label className="form-group">
                  <span className="filter-select-small">Institution</span>
                  <select className="share-select" value={newUserInstitution} onChange={(e) => setNewUserInstitution(e.target.value)}>
                    {INSTITUTION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </label>
                {newUserType === 'student' && (
                  <label className="form-group">
                    <span className="filter-select-small">Class</span>
                    <select className="share-select" value={newUserClass} onChange={(e) => setNewUserClass(e.target.value)} required>
                      {ACL_CLASS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="form-group">
                  <span className="filter-select-small">Division (optional)</span>
                  <input type="text" className="share-select" value={newUserDivision} onChange={(e) => setNewUserDivision(e.target.value)} placeholder="Section A" />
                </label>
              </div>
              <button type="submit" className="btn btn-primary btn-sm" disabled={adminUserBusy}>
                {adminUserBusy ? 'Adding…' : 'Add user'}
              </button>
            </form>
          </div>

          <div className="account-card">
            <h2>All users</h2>
            {adminUsersLoading ? (
              <p className="account-page-subtitle">Loading users…</p>
            ) : (
              <div className="admin-users-table-wrap">
                <table className="gdrive-table admin-users-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>User type</th>
                      <th>Institution</th>
                      <th>Class</th>
                      <th>Division</th>
                      <th>Account</th>
                      <th aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {adminUsers.map((row) => (
                      <tr key={row.email}>
                        <td>{row.full_name || '—'}</td>
                        <td>{row.email}</td>
                        <td>{formatUserTypeLabel(row.user_type)}</td>
                        <td>{INSTITUTION_OPTIONS.find((i) => i.value === row.institution)?.label || row.institution || '—'}</td>
                        <td>{row.class_grade ? formatClassFilterLabel(row.class_grade) : '—'}</td>
                        <td>{row.class_division || '—'}</td>
                        <td>{row.registered ? 'Registered' : 'Roster only'}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => openEditRosterUser(row)}
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!adminUsers.length && !adminUsersLoading ? (
                  <p className="account-page-subtitle">No users on the roster yet.</p>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </section>

      {editingRosterUser && (
        <Modal
          title="Edit user"
          icon={Pencil}
          cardClassName="modal--admin-edit-user"
          onClose={() => {
            if (!adminUserBusy) setEditingRosterUser(null);
          }}
        >
          <form id="admin-edit-roster-user-form" onSubmit={handleUpdateRosterUser}>
            <div className="move-modal-body">
              <div className="admin-user-form-grid admin-user-form-grid--modal">
                <label className="form-group">
                  <span className="filter-select-small">Full name</span>
                  <input type="text" className="share-select" value={editUserName} onChange={(e) => setEditUserName(e.target.value)} />
                </label>
                <label className="form-group">
                  <span className="filter-select-small">Email</span>
                  <input type="email" className="share-select" value={editUserEmail} onChange={(e) => setEditUserEmail(e.target.value)} required />
                </label>
                <label className="form-group">
                  <span className="filter-select-small">User type</span>
                  <select className="share-select" value={editUserType} onChange={(e) => setEditUserType(e.target.value)}>
                    {ADMIN_USER_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </label>
                <label className="form-group">
                  <span className="filter-select-small">Institution</span>
                  <select className="share-select" value={editUserInstitution} onChange={(e) => setEditUserInstitution(e.target.value)}>
                    {INSTITUTION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </label>
                {editUserType === 'student' && (
                  <label className="form-group">
                    <span className="filter-select-small">Class</span>
                    <select className="share-select" value={editUserClass} onChange={(e) => setEditUserClass(e.target.value)} required>
                      {ACL_CLASS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="form-group">
                  <span className="filter-select-small">Division (optional)</span>
                  <input type="text" className="share-select" value={editUserDivision} onChange={(e) => setEditUserDivision(e.target.value)} placeholder="Section A" />
                </label>
              </div>
            </div>
          </form>
          <div className="modal-actions-footer">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingRosterUser(null)} disabled={adminUserBusy}>
              Cancel
            </button>
            <button type="submit" form="admin-edit-roster-user-form" className="btn btn-primary btn-sm" disabled={adminUserBusy}>
              {adminUserBusy ? 'Saving…' : 'Save'}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
