import React from 'react';
import {
  X,
  Download,
  FolderInput,
  LayoutGrid,
  ChevronRight,
  ArrowLeft,
  HardDrive,
  Folder,
  Share2,
  Copy,
  ShieldCheck,
  Pencil,
  Lock,
  Filter,
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { AccessRulesEditor } from '../common/AccessRulesEditor';
import { VAULT_SECTION_SUGGESTIONS, FILTER_DEFINITIONS } from '../../constants/vault';

export function WorkspaceModals({
  selectedFileForPreview,
  setSelectedFileForPreview,
  getDocTypeIcon,
  renderCardThumbnail,
  handleDownloadDocument,
  movingDoc,
  movingFolder,
  closeOrganizeModal,
  organizeModalSection,
  setOrganizeModalSection,
  organizeSectionChoices,
  organizeSectionLabel,
  isDocAtOrganizeLocation,
  isFolderAtOrganizeLocation,
  handleOrganizeDocument,
  handleOrganizeFolder,
  organizeFoldersInSection,
  sharingDoc,
  setSharingDoc,
  showToast,
  pendingUpload,
  setPendingUpload,
  uploadAccessRules,
  setUploadAccessRules,
  aclBusy,
  completePendingUpload,
  aclManageDoc,
  setAclManageDoc,
  aclManageRules,
  setAclManageRules,
  saveDocumentAccessRules,
  pendingFolderCreate,
  setPendingFolderCreate,
  newFolderName,
  setNewFolderName,
  folderCreateAccessRules,
  setFolderCreateAccessRules,
  completePendingFolderCreate,
  aclManageFolder,
  setAclManageFolder,
  aclManageFolderRules,
  setAclManageFolderRules,
  saveFolderAccessRules,
  renamingDoc,
  setRenamingDoc,
  handleRenameSubmit,
  renameInputVal,
  setRenameInputVal,
  renamingFolder,
  setRenamingFolder,
  handleRenameFolderSubmit,
  renameFolderInputVal,
  setRenameFolderInputVal,
  sharingFolder,
  setSharingFolder,
  sectionToDelete,
  closeDeleteVaultSectionModal,
  sectionDeleteBusy,
  deleteSectionError,
  handleDeleteVaultSection,
  deleteSectionPassword,
  setDeleteSectionPassword,
  showNewSectionModal,
  setShowNewSectionModal,
  handleCreateVaultSection,
  newSectionNameInput,
  setNewSectionNameInput,
  showCreateFilterModal,
  setShowCreateFilterModal,
  handleAddCustomFilter,
  filterCategory,
  setFilterCategory,
  filterVal,
  setFilterVal,
}) {
  return (
    <>
      {selectedFileForPreview && (
        <div className="gdrive-modal-overlay" onClick={() => setSelectedFileForPreview(null)}>
          <div className="gdrive-preview-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="preview-modal-header">
              <div className="modal-title-row">
                {getDocTypeIcon(selectedFileForPreview.type)}
                <h3>{selectedFileForPreview.title}</h3>
              </div>
              <div className="modal-header-actions">
                <button className="modal-close-icon-btn" onClick={() => setSelectedFileForPreview(null)}>
                  <X size={20} />
                </button>
              </div>
            </div>
            <div className="preview-modal-body">
              {renderCardThumbnail(selectedFileForPreview)}
            </div>
            <div className="preview-modal-meta">
              <div className="meta-pill"><span>Size:</span> {selectedFileForPreview.size}</div>
              <div className="meta-pill"><span>Date:</span> {selectedFileForPreview.date}</div>
              <button
                type="button"
                className="btn btn-primary btn-sm preview-modal-download"
                onClick={() => handleDownloadDocument(selectedFileForPreview)}
              >
                <Download size={16} />
                <span>Download</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {(movingDoc || movingFolder) && (
        <Modal
          title={`Organize "${movingDoc?.title || movingFolder?.name}"`}
          icon={FolderInput}
          onClose={closeOrganizeModal}
        >
          <div className="move-modal-body">
            {organizeModalSection == null ? (
              <>
                <p className="move-prompt-text">Choose a section:</p>
                <div className="move-folders-list">
                  {organizeSectionChoices.map((section) => (
                    <button
                      key={section.key}
                      type="button"
                      className="move-folder-option move-section-option"
                      onClick={() => setOrganizeModalSection(section.key)}
                    >
                      <LayoutGrid size={18} />
                      <span>{section.name}</span>
                      <span className="organize-section-count">
                        {section.folderCount} folder{section.folderCount === 1 ? '' : 's'}
                      </span>
                      <ChevronRight size={16} className="organize-section-chevron" />
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="organize-modal-back"
                  onClick={() => setOrganizeModalSection(null)}
                >
                  <ArrowLeft size={16} />
                  <span>{organizeSectionLabel(organizeModalSection)}</span>
                </button>
                <p className="move-prompt-text">Choose a folder:</p>
                <div className="move-folders-list">
                  <button
                    type="button"
                    className={`move-folder-option ${
                      movingDoc
                        ? isDocAtOrganizeLocation(null, organizeModalSection) ? 'current-location' : ''
                        : isFolderAtOrganizeLocation(null, organizeModalSection) ? 'current-location' : ''
                    }`}
                    onClick={() => (
                      movingDoc
                        ? handleOrganizeDocument(null, organizeModalSection)
                        : handleOrganizeFolder(null, organizeModalSection)
                    )}
                  >
                    <HardDrive size={18} />
                    <span>Section root</span>
                    {(movingDoc
                      ? isDocAtOrganizeLocation(null, organizeModalSection)
                      : isFolderAtOrganizeLocation(null, organizeModalSection)) && (
                      <span className="current-badge">Current</span>
                    )}
                  </button>
                  {organizeFoldersInSection(organizeModalSection).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`move-folder-option ${
                        movingDoc
                          ? isDocAtOrganizeLocation(f.id, organizeModalSection) ? 'current-location' : ''
                          : isFolderAtOrganizeLocation(f.id, organizeModalSection) ? 'current-location' : ''
                      }`}
                      onClick={() => (
                        movingDoc
                          ? handleOrganizeDocument(f.id, organizeModalSection)
                          : handleOrganizeFolder(f.id, organizeModalSection)
                      )}
                    >
                      <Folder size={18} />
                      <span>{f.name}</span>
                      {(movingDoc
                        ? isDocAtOrganizeLocation(f.id, organizeModalSection)
                        : isFolderAtOrganizeLocation(f.id, organizeModalSection)) && (
                        <span className="current-badge">Current</span>
                      )}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="modal-actions-footer">
            <button type="button" className="btn btn-secondary btn-sm" onClick={closeOrganizeModal}>
              Cancel
            </button>
          </div>
        </Modal>
      )}

      {sharingDoc && (
        <Modal title={`Share "${sharingDoc.title}"`} icon={Share2} onClose={() => setSharingDoc(null)}>
          <div className="share-modal-body">
            <div className="share-link-section">
              <label>Shareable Link</label>
              <div className="copy-link-box">
                <input
                  type="text"
                  readOnly
                  value={`https://eduvault.school.edu/share/doc-${sharingDoc.id}`}
                />
                <button
                  className="btn btn-primary btn-sm copy-btn"
                  onClick={() => {
                    navigator.clipboard?.writeText(`https://eduvault.school.edu/share/doc-${sharingDoc.id}`);
                    showToast('Link copied to clipboard!', 'check-circle');
                  }}
                >
                  <Copy size={14} />
                  <span>Copy Link</span>
                </button>
              </div>
            </div>

            <div className="share-permissions-section">
              <label>Access Level</label>
              <select defaultValue="view" className="share-select">
                <option value="view">Anyone with link can view (Read-only)</option>
                <option value="comment">Class students can comment</option>
                <option value="edit">Teaching staff can edit</option>
              </select>
            </div>
          </div>

          <div className="modal-actions-footer">
            <button
              className="btn btn-primary btn-sm"
              onClick={() => {
                showToast(`Share settings saved for "${sharingDoc.title}"`, 'check-circle');
                setSharingDoc(null);
              }}
            >
              Done
            </button>
          </div>
        </Modal>
      )}

      {pendingUpload && (
        <Modal
          title={`Access rules — ${pendingUpload.newDoc.title}`}
          icon={ShieldCheck}
          cardClassName="modal--scroll-body"
          onClose={() => setPendingUpload(null)}
        >
          <div className="modal-scroll-body">
            <AccessRulesEditor rules={uploadAccessRules} onChange={setUploadAccessRules} />
          </div>
          <div className="modal-actions-footer">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPendingUpload(null)} disabled={aclBusy}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={completePendingUpload} disabled={aclBusy}>
              {aclBusy ? 'Uploading…' : 'Upload'}
            </button>
          </div>
        </Modal>
      )}

      {aclManageDoc && (
        <Modal title={`Access rules — ${aclManageDoc.title}`} icon={ShieldCheck} onClose={() => setAclManageDoc(null)}>
          <AccessRulesEditor rules={aclManageRules} onChange={setAclManageRules} />
          <div className="modal-actions-footer">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAclManageDoc(null)} disabled={aclBusy}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={saveDocumentAccessRules} disabled={aclBusy}>
              {aclBusy ? 'Saving…' : 'Save'}
            </button>
          </div>
        </Modal>
      )}

      {pendingFolderCreate && (
        <Modal
          title="New folder"
          icon={Folder}
          cardClassName="modal--scroll-body"
          onClose={() => {
            if (!aclBusy) {
              setPendingFolderCreate(null);
              setNewFolderName('');
            }
          }}
        >
          <div className="modal-scroll-body">
            <div className="move-modal-body">
              <label className="filter-select-small" htmlFor="new-folder-name">Folder name</label>
              <input
                id="new-folder-name"
                type="text"
                className="share-select"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                autoFocus
                required
              />
            </div>
            <AccessRulesEditor rules={folderCreateAccessRules} onChange={setFolderCreateAccessRules} />
          </div>
          <div className="modal-actions-footer">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setPendingFolderCreate(null);
                setNewFolderName('');
              }}
              disabled={aclBusy}
            >
              Cancel
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={completePendingFolderCreate} disabled={aclBusy}>
              {aclBusy ? 'Saving…' : 'Save'}
            </button>
          </div>
        </Modal>
      )}

      {aclManageFolder && (
        <Modal title={`Access rules — ${aclManageFolder.name}`} icon={ShieldCheck} onClose={() => setAclManageFolder(null)}>
          <AccessRulesEditor rules={aclManageFolderRules} onChange={setAclManageFolderRules} />
          <div className="modal-actions-footer">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAclManageFolder(null)} disabled={aclBusy}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={saveFolderAccessRules} disabled={aclBusy}>
              {aclBusy ? 'Saving…' : 'Save'}
            </button>
          </div>
        </Modal>
      )}

      {renamingDoc && (
        <Modal title="Rename" icon={Pencil} onClose={() => setRenamingDoc(null)}>
          <form onSubmit={handleRenameSubmit}>
            <div className="move-modal-body">
              <input
                type="text"
                className="share-select"
                value={renameInputVal}
                onChange={(e) => setRenameInputVal(e.target.value)}
                autoFocus
                required
              />
            </div>

            <div className="modal-actions-footer">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRenamingDoc(null)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary btn-sm">
                OK
              </button>
            </div>
          </form>
        </Modal>
      )}

      {renamingFolder && (
        <Modal title="Rename folder" icon={Pencil} onClose={() => setRenamingFolder(null)}>
          <form onSubmit={handleRenameFolderSubmit}>
            <div className="move-modal-body">
              <input
                type="text"
                className="share-select"
                value={renameFolderInputVal}
                onChange={(e) => setRenameFolderInputVal(e.target.value)}
                autoFocus
                required
              />
            </div>

            <div className="modal-actions-footer">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRenamingFolder(null)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary btn-sm">
                OK
              </button>
            </div>
          </form>
        </Modal>
      )}

      {sharingFolder && (
        <Modal title={`Share folder "${sharingFolder.name}"`} icon={Share2} onClose={() => setSharingFolder(null)}>
          <div className="share-modal-body">
            <div className="share-link-section">
              <label>Folder Shareable Link</label>
              <div className="copy-link-box">
                <input
                  type="text"
                  readOnly
                  value={`https://eduvault.school.edu/share/folder-${sharingFolder.id}`}
                />
                <button
                  className="btn btn-primary btn-sm copy-btn"
                  onClick={() => {
                    navigator.clipboard?.writeText(`https://eduvault.school.edu/share/folder-${sharingFolder.id}`);
                    showToast('Folder link copied to clipboard!', 'check-circle');
                  }}
                >
                  <Copy size={14} />
                  <span>Copy Link</span>
                </button>
              </div>
            </div>

            <div className="share-permissions-section">
              <label>Access Level</label>
              <select defaultValue="view" className="share-select">
                <option value="view">Anyone in institution can view (Read-only)</option>
                <option value="edit">Organizers &amp; Teaching staff can add/edit</option>
              </select>
            </div>
          </div>

          <div className="modal-actions-footer">
            <button
              className="btn btn-primary btn-sm"
              onClick={() => {
                showToast(`Share settings saved for folder "${sharingFolder.name}"`, 'check-circle');
                setSharingFolder(null);
              }}
            >
              Done
            </button>
          </div>
        </Modal>
      )}

      {sectionToDelete && (
        <div
          className="logout-confirm-overlay"
          onClick={closeDeleteVaultSectionModal}
          role="presentation"
        >
          <div
            className="logout-confirm-dialog account-delete-dialog"
            role="dialog"
            aria-labelledby="delete-section-title"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="logout-confirm-close"
              onClick={closeDeleteVaultSectionModal}
              aria-label="Close"
              disabled={sectionDeleteBusy}
            >
              <X size={18} />
            </button>
            <h2 id="delete-section-title">Delete &quot;{sectionToDelete.name}&quot;?</h2>
            <p className="account-delete-dialog-copy">
              All folders and files in this section will be permanently removed. This cannot be undone.
            </p>
            {deleteSectionError ? <p className="auth-error" role="alert">{deleteSectionError}</p> : null}
            <form onSubmit={handleDeleteVaultSection} className="account-delete-form auth-form">
              <div className="form-group">
                <label htmlFor="delete-section-password">Password</label>
                <div className="input-wrapper">
                  <Lock size={16} />
                  <input
                    id="delete-section-password"
                    type="password"
                    autoComplete="current-password"
                    value={deleteSectionPassword}
                    onChange={(e) => setDeleteSectionPassword(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="logout-confirm-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={closeDeleteVaultSectionModal}
                  disabled={sectionDeleteBusy}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary account-delete-btn" disabled={sectionDeleteBusy}>
                  {sectionDeleteBusy ? 'Deleting…' : 'Delete section'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showNewSectionModal && (
        <Modal title="Create vault section" icon={LayoutGrid} onClose={() => setShowNewSectionModal(false)}>
          <form onSubmit={handleCreateVaultSection} className="vault-section-form">
            <div className="move-modal-body">
              <label className="vault-section-label" htmlFor="vault-section-name">Section name</label>
              <input
                id="vault-section-name"
                type="text"
                className="share-select"
                placeholder="e.g. Textbooks"
                value={newSectionNameInput}
                onChange={(e) => setNewSectionNameInput(e.target.value)}
                required
                autoFocus
              />
              <p className="vault-section-hint">Quick ideas (admin &amp; teacher only):</p>
              <div className="vault-section-suggestions">
                {VAULT_SECTION_SUGGESTIONS.map((name) => (
                  <button
                    key={name}
                    type="button"
                    className="vault-section-suggestion-chip"
                    onClick={() => setNewSectionNameInput(name)}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
            <div className="modal-actions-footer">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowNewSectionModal(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary btn-sm">
                Create section
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showCreateFilterModal && (
        <Modal title="Create Custom Filter" icon={Filter} onClose={() => setShowCreateFilterModal(false)}>
          <form onSubmit={handleAddCustomFilter}>
            <div className="move-modal-body">
              <div className="share-link-section">
                <label>Filter Dimension</label>
                <select
                  className="share-select"
                  value={filterCategory}
                  onChange={(e) => {
                    const newCat = e.target.value;
                    setFilterCategory(newCat);
                    setFilterVal(FILTER_DEFINITIONS[newCat].options[0].value);
                  }}
                >
                  {Object.entries(FILTER_DEFINITIONS).map(([catKey, catDef]) => (
                    <option key={catKey} value={catKey}>{catDef.label}</option>
                  ))}
                </select>
              </div>

              <div className="share-permissions-section">
                <label>Filter Value</label>
                <select
                  className="share-select"
                  value={filterVal}
                  onChange={(e) => setFilterVal(e.target.value)}
                >
                  {FILTER_DEFINITIONS[filterCategory].options.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="modal-actions-footer">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowCreateFilterModal(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary btn-sm">
                Apply Filter
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
