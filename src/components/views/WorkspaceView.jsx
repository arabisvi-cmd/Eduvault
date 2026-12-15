import React from 'react';
import {
  Plus,
  PanelLeftClose,
  PanelLeft,
  Folder,
  UploadCloud,
  LayoutGrid,
  Home,
  ChevronRight,
  ChevronDown,
  Trash2,
  Users,
  Clock,
  Star,
  Cloud,
  Search,
  X,
  ArrowLeft,
  Filter,
  FolderOpen,
  RotateCcw,
} from 'lucide-react';
import { TableColGroup, ResizableTh } from '../../useResizableColumns';
import { formatDocumentAccessSummary, formatFolderAccessSummary } from '../../folderAccessSummary';
import { TRASH_RETENTION_DAYS } from '../../constants/vault';
import { formatFolderPathLabel, formatDocOriginalPath, trashDaysRemaining } from '../../utils/vaultHelpers';

export function WorkspaceView({
  workspaceSidebarOpen,
  setWorkspaceSidebarOpen,
  workspaceCanWrite,
  newDropdownRef,
  showNewDropdown,
  setShowNewDropdown,
  setFolderCreateAccessRules,
  setNewFolderName,
  setPendingFolderCreate,
  activeVaultSectionId,
  activeFolderId,
  setActiveFolderId,
  setSuggestedFoldersOpen,
  suggestedFoldersOpen,
  workspaceFileInputRef,
  handleWorkspaceFileUpload,
  setNewSectionNameInput,
  setShowNewSectionModal,
  trashNavActive,
  selectedNav,
  setSelectedNav,
  navigate,
  vaultSections,
  openDeleteVaultSectionModal,
  workspaceSearchQuery,
  setWorkspaceSearchQuery,
  currentUser,
  renderAcademicFilterSelects,
  clearDocumentFilters,
  documentFiltersAreActive,
  setFilterCategory,
  setFilterVal,
  setShowCreateFilterModal,
  customFilters,
  handleRemoveCustomFilter,
  getBreadcrumb,
  folders,
  trashIsEmpty,
  trashedFolders,
  trashedDocs,
  foldersForPaths,
  handleRestoreFolderFromTrash,
  setSelectedFileForPreview,
  getDocTypeIcon,
  handleRestoreDocumentFromTrash,
  workspaceChildFolders,
  folderTableColumnCount,
  folderTableColumns,
  foldersForGrid,
  folderOptionsMenu,
  suggestedFilesOpen,
  setSuggestedFilesOpen,
  workspaceFilteredDocs,
  filesTableColumnCount,
  filesTableColumns,
  documentOptionsMenu,
  showToast,
}) {
  return (
    <div className="gdrive-layout">
      <aside className={`gdrive-sidebar${workspaceSidebarOpen ? '' : ' is-collapsed'}`}>
        {workspaceCanWrite && (
          <div className="gdrive-new-wrapper" ref={newDropdownRef}>
            <div className="gdrive-sidebar-new-row">
              <button
                className="gdrive-new-btn"
                onClick={() => setShowNewDropdown(!showNewDropdown)}
              >
                <Plus size={22} className="gdrive-plus-icon" />
                <span>New</span>
              </button>
              <button
                type="button"
                className="gdrive-sidebar-toggle"
                onClick={() => setWorkspaceSidebarOpen(false)}
                aria-expanded={workspaceSidebarOpen}
                aria-label="Hide sidebar"
                title="Hide sidebar"
              >
                <PanelLeftClose size={20} />
              </button>
            </div>

            {showNewDropdown && (
              <div className="gdrive-new-dropdown">
                <button
                  className="dropdown-item"
                  onClick={() => {
                    setFolderCreateAccessRules({ roles: ['admin', 'teacher', 'student'], class_grades: [] });
                    setNewFolderName('Untitled folder');
                    setPendingFolderCreate({
                      vaultSectionId: activeVaultSectionId || null,
                      parentFolderId: activeFolderId || null,
                    });
                    setShowNewDropdown(false);
                    setSuggestedFoldersOpen(true);
                  }}
                >
                  <Folder size={18} />
                  <span>New folder</span>
                </button>
                <div className="dropdown-divider"></div>
                <button
                  className="dropdown-item"
                  onClick={() => {
                    workspaceFileInputRef.current.click();
                  }}
                >
                  <UploadCloud size={18} />
                  <span>File upload</span>
                </button>
                <div className="dropdown-divider"></div>
                <button
                  type="button"
                  className="dropdown-item"
                  onClick={() => {
                    setNewSectionNameInput('');
                    setShowNewDropdown(false);
                    setShowNewSectionModal(true);
                  }}
                >
                  <LayoutGrid size={18} />
                  <span>New section</span>
                </button>
              </div>
            )}

            <input
              type="file"
              ref={workspaceFileInputRef}
              style={{ display: 'none' }}
              onChange={handleWorkspaceFileUpload}
            />
          </div>
        )}

        <nav className="gdrive-nav-list">
          <button
            className={`gdrive-nav-item ${!trashNavActive && selectedNav === 'home' && activeFolderId === null ? 'active' : ''}`}
            onClick={() => { navigate('/workspace'); setSelectedNav('home'); setActiveFolderId(null); }}
          >
            <Home size={18} />
            <span>Home</span>
          </button>

          {vaultSections.map((section) => (
            <div key={section.id} className="gdrive-nav-section-row">
              <button
                type="button"
                className={`gdrive-nav-item gdrive-nav-item-section${selectedNav === `section:${section.id}` ? ' active' : ''}`}
                onClick={() => {
                  navigate('/workspace');
                  setSelectedNav(`section:${section.id}`);
                  setActiveFolderId(null);
                }}
              >
                <ChevronRight size={14} className="nav-chevron" />
                <LayoutGrid size={18} />
                <span>{section.name}</span>
              </button>
              {workspaceCanWrite && (
                <button
                  type="button"
                  className="vault-section-delete-btn"
                  title={`Delete ${section.name}`}
                  aria-label={`Delete section ${section.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    openDeleteVaultSectionModal(section);
                  }}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          ))}

          <button
            className={`gdrive-nav-item ${selectedNav === 'shared' ? 'active' : ''}`}
            onClick={() => { navigate('/workspace'); setSelectedNav('shared'); setActiveFolderId(null); }}
          >
            <Users size={18} />
            <span>Shared with me</span>
          </button>

          <div className="gdrive-nav-divider"></div>

          <button
            className={`gdrive-nav-item ${selectedNav === 'recent' ? 'active' : ''}`}
            onClick={() => { navigate('/workspace'); setSelectedNav('recent'); setActiveFolderId(null); }}
          >
            <Clock size={18} />
            <span>Recent</span>
          </button>

          <button
            className={`gdrive-nav-item ${selectedNav === 'starred' ? 'active' : ''}`}
            onClick={() => { navigate('/workspace'); setSelectedNav('starred'); setActiveFolderId(null); }}
          >
            <Star size={18} />
            <span>Starred</span>
          </button>

          {workspaceCanWrite && (
            <>
              <div className="gdrive-nav-divider"></div>
              <button
                className={`gdrive-nav-item ${trashNavActive ? 'active' : ''}`}
                onClick={() => { navigate('/workspace/trash'); setActiveFolderId(null); }}
              >
                <Trash2 size={18} />
                <span>Trash</span>
              </button>
            </>
          )}
        </nav>

        <div className="eduvault-storage-card">
          <div className="storage-card-header">
            <div className="storage-card-icon-wrap">
              <Cloud size={16} />
            </div>
            <div className="storage-card-title-group">
              <span className="storage-card-label">School library</span>
              <span className="storage-card-plan">Institution quota</span>
            </div>
            <span className="storage-card-percent">14%</span>
          </div>

          <div className="storage-card-meter-container">
            <div className="storage-meter-track">
              <div className="storage-meter-gradient-fill" style={{ width: '14.2%' }}></div>
            </div>
          </div>

          <div className="storage-stats-row">
            <span className="storage-stat-main">14.2 GB of 100 GB library used</span>
            <span className="storage-stat-sub">85.8 GB free</span>
          </div>
        </div>
      </aside>

      <main className="gdrive-main-pane">
        {!workspaceCanWrite && (
          <p className="workspace-readonly-notice" role="status">
            Read-only access — you can browse, open, and download. Editing and sharing are disabled.
          </p>
        )}

        <div className="gdrive-top-bar">
          <div className="gdrive-top-bar-search-row">
            {!workspaceSidebarOpen && (
              <button
                type="button"
                className="gdrive-sidebar-toggle gdrive-sidebar-reopen-btn"
                onClick={() => setWorkspaceSidebarOpen(true)}
                aria-label="Show sidebar"
                title="Show sidebar"
              >
                <PanelLeft size={20} />
              </button>
            )}
            <div className="gdrive-search-input-wrapper">
              <Search size={18} className="gdrive-search-icon" />
              <input
                type="text"
                placeholder="Search documents, lectures, lab reports..."
                value={workspaceSearchQuery}
                onChange={(e) => setWorkspaceSearchQuery(e.target.value)}
              />
              {workspaceSearchQuery && (
                <button className="clear-search-btn" onClick={() => setWorkspaceSearchQuery('')}>
                  <X size={16} />
                </button>
              )}
            </div>
            {!currentUser && (
              <button
                type="button"
                className="btn btn-secondary btn-sm workspace-back-btn"
                onClick={() => navigate('/')}
              >
                <ArrowLeft size={16} />
                <span>Back to overview</span>
              </button>
            )}
          </div>

          <div className="workspace-academic-filters-bar">
            {renderAcademicFilterSelects('workspace-academic-filters', true)}
            <button
              type="button"
              className="btn btn-secondary btn-sm clear-filters-btn"
              onClick={clearDocumentFilters}
              disabled={!documentFiltersAreActive}
            >
              Clear filters
            </button>
          </div>

          <div className="gdrive-filter-chips">
            <button
              className="create-filter-btn"
              onClick={() => {
                setFilterCategory('class');
                setFilterVal('class-10');
                setShowCreateFilterModal(true);
              }}
            >
              <Filter size={14} />
              <span>+ Create filter</span>
            </button>

            {customFilters.map((cf) => (
              <div key={cf.id} className="active-custom-chip">
                <span>{cf.label}</span>
                <button
                  className="chip-remove-btn"
                  onClick={() => handleRemoveCustomFilter(cf.id)}
                  title="Remove filter"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="gdrive-content-canvas">
          <div className="gdrive-canvas-header">
            <div className="canvas-title-wrapper">
              {activeFolderId ? (
                <div className="folder-navigation-header">
                  <button
                    className="folder-back-btn"
                    onClick={() => setActiveFolderId(null)}
                    title="Go back to all folders"
                  >
                    <ArrowLeft size={18} />
                    <span>Back</span>
                  </button>
                  <div className="folder-breadcrumbs">
                    <span className="crumb-link" onClick={() => setActiveFolderId(null)}>{getBreadcrumb()}</span>
                    <ChevronRight size={16} className="crumb-sep" />
                    <span className="crumb-active">{folders.find((f) => f.id === activeFolderId)?.name || 'Folder'}</span>
                  </div>
                </div>
              ) : trashNavActive ? (
                <h1 className="gdrive-title" data-testid="workspace-context-title">Trash</h1>
              ) : (
                <h1 className="gdrive-title" data-testid="workspace-context-title">{getBreadcrumb()}</h1>
              )}
            </div>
          </div>

          {trashNavActive && (
            <div className="gdrive-section trash-page-section">
              <p className="workspace-readonly-notice trash-retention-notice" role="status">
                Items in trash are permanently deleted after {TRASH_RETENTION_DAYS} days.
              </p>
              {trashIsEmpty ? (
                <div className="empty-files-box">
                  <Trash2 size={48} style={{ opacity: 0.3, marginBottom: '0.75rem' }} />
                  <p>Trash is empty.</p>
                </div>
              ) : (
                <div className="gdrive-files-table-wrapper">
                  <table className="gdrive-table gdrive-table-resizable">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Original location</th>
                        <th>Days left</th>
                        <th aria-label="Actions" />
                      </tr>
                    </thead>
                    <tbody>
                      {trashedFolders.map((folder) => (
                        <tr key={`trash-folder-${folder.id}`}>
                          <td className="table-name-cell">
                            <span className="table-name-cell-inner">
                              <Folder size={16} className="gdrive-folder-list-icon" aria-hidden="true" />
                              <span>{folder.name}</span>
                            </span>
                          </td>
                          <td>{formatFolderPathLabel(foldersForPaths, folder)}</td>
                          <td>{trashDaysRemaining(folder.deletedAt)}</td>
                          <td className="table-actions-cell">
                            <button
                              type="button"
                              className="table-action-icon"
                              onClick={(e) => handleRestoreFolderFromTrash(folder, e)}
                              title="Restore folder"
                            >
                              <RotateCcw size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {trashedDocs.map((doc) => (
                        <tr key={`trash-doc-${doc.id}`} onClick={() => setSelectedFileForPreview(doc)}>
                          <td className="table-name-cell">
                            <span className="table-name-cell-inner">
                              {getDocTypeIcon(doc.type)}
                              <span>{doc.title}</span>
                            </span>
                          </td>
                          <td>{formatDocOriginalPath(doc, foldersForPaths)}</td>
                          <td>{trashDaysRemaining(doc.deletedAt)}</td>
                          <td className="table-actions-cell" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              className="table-action-icon"
                              onClick={(e) => handleRestoreDocumentFromTrash(doc.id, doc.title, e)}
                              title="Restore file"
                            >
                              <RotateCcw size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {!trashNavActive && (activeFolderId === null || workspaceChildFolders.length > 0) && (
            <div className="gdrive-section">
              {activeFolderId !== null && (
                <div
                  className="gdrive-section-title"
                  onClick={() => setSuggestedFoldersOpen(!suggestedFoldersOpen)}
                >
                  {suggestedFoldersOpen ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                  <span>Subfolders</span>
                </div>
              )}

              {(activeFolderId === null || suggestedFoldersOpen) && (
                <div className="gdrive-files-table-wrapper gdrive-folders-table-wrapper">
                  <table className="gdrive-table gdrive-folders-table gdrive-table-resizable">
                    <TableColGroup columnCount={folderTableColumnCount} widths={folderTableColumns.widths} />
                    <thead>
                      <tr>
                        <ResizableTh index={0} resizeHandleProps={folderTableColumns.resizeHandleProps}>
                          Name
                        </ResizableTh>
                        {activeFolderId === null ? (
                          <ResizableTh index={1} resizeHandleProps={folderTableColumns.resizeHandleProps}>
                            Access
                          </ResizableTh>
                        ) : null}
                        <ResizableTh
                          index={activeFolderId === null ? 2 : 1}
                          alignRight
                          blankHeader
                          resizeHandleProps={folderTableColumns.resizeHandleProps}
                        />
                      </tr>
                    </thead>
                    <tbody>
                      {foldersForGrid.map((folder) => (
                        <tr key={folder.id} onClick={() => setActiveFolderId(folder.id)}>
                          <td className="table-name-cell">
                            <span className="table-name-cell-inner">
                              <Folder size={16} className="gdrive-folder-list-icon" aria-hidden="true" />
                              <span>{folder.name}</span>
                            </span>
                          </td>
                          {activeFolderId === null ? (
                            <td className="folder-list-access-cell">{formatFolderAccessSummary(folder)}</td>
                          ) : null}
                          <td className="folder-list-actions-cell" onClick={(e) => e.stopPropagation()}>
                            {folderOptionsMenu(folder)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {!trashNavActive && activeFolderId !== null && (
            <div className="gdrive-section">
              <div className="gdrive-files-section-header">
                <div
                  className="gdrive-section-title"
                  onClick={() => setSuggestedFilesOpen(!suggestedFilesOpen)}
                >
                  {suggestedFilesOpen ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                  <span>Files</span>
                </div>
              </div>

              {suggestedFilesOpen && (
                <>
                  {workspaceFilteredDocs.length === 0 ? (
                    <div className="empty-files-box">
                      <FolderOpen size={48} style={{ opacity: 0.3, marginBottom: '0.75rem' }} />
                      <p>No documents match your search or filter criteria.</p>
                    </div>
                  ) : (
                    <div className="gdrive-files-table-wrapper gdrive-folders-table-wrapper">
                      <table className="gdrive-table gdrive-table-resizable">
                        <TableColGroup columnCount={filesTableColumnCount} widths={filesTableColumns.widths} />
                        <thead>
                          <tr>
                            <ResizableTh index={0} resizeHandleProps={filesTableColumns.resizeHandleProps}>
                              Name
                            </ResizableTh>
                            <ResizableTh index={1} resizeHandleProps={filesTableColumns.resizeHandleProps}>
                              Access
                            </ResizableTh>
                            <ResizableTh index={2} resizeHandleProps={filesTableColumns.resizeHandleProps}>
                              Last modified
                            </ResizableTh>
                            <ResizableTh index={3} resizeHandleProps={filesTableColumns.resizeHandleProps}>
                              File size
                            </ResizableTh>
                            <ResizableTh
                              index={4}
                              alignRight
                              blankHeader
                              resizeHandleProps={filesTableColumns.resizeHandleProps}
                            />
                          </tr>
                        </thead>
                        <tbody>
                          {workspaceFilteredDocs.map((doc) => (
                            <tr key={doc.id} onClick={() => setSelectedFileForPreview(doc)}>
                              <td className="table-name-cell">
                                <span className="table-name-cell-inner">
                                  {getDocTypeIcon(doc.type)}
                                  <span>{doc.title}</span>
                                </span>
                              </td>
                              <td className="folder-list-access-cell">{formatDocumentAccessSummary(doc)}</td>
                              <td>{doc.date}</td>
                              <td>{doc.size}</td>
                              <td className="table-actions-cell" onClick={(e) => e.stopPropagation()}>
                                {documentOptionsMenu(doc)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div className="view-more-container">
                    <button className="view-more-link" onClick={() => showToast('All academic vault documents loaded', 'info')}>
                      View more
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
