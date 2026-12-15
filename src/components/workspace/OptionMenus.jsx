import React from 'react';
import {
  MoreVertical,
  Download,
  Pencil,
  UserPlus,
  ChevronRight,
  ShieldCheck,
  Folder,
  Info,
  Trash2,
} from 'lucide-react';
import { formatDocMetaLine } from './docVisuals';

export function DocumentOptionsMenu({
  doc,
  activeMenuDocId,
  setActiveMenuDocId,
  setActiveMenuFolderId,
  handleDownloadDocument,
  workspaceCanWrite,
  setRenamingDoc,
  setRenameInputVal,
  setSharingDoc,
  openDocumentAccessRules,
  openOrganizeForDoc,
  showToast,
  handleMoveDocumentToTrash,
}) {
  return (
    <div className="file-menu-wrapper folder-menu-wrapper" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className="folder-more-btn"
        onClick={(e) => {
          e.stopPropagation();
          setActiveMenuDocId(activeMenuDocId === doc.id ? null : doc.id);
          setActiveMenuFolderId(null);
        }}
        title="File options"
      >
        <MoreVertical size={16} />
      </button>
      {activeMenuDocId === doc.id && (
        <div className="card-context-menu gdrive-ref-menu context-menu-drop-end">
          <button
            type="button"
            className="context-menu-item"
            onClick={() => {
              handleDownloadDocument(doc);
              setActiveMenuDocId(null);
            }}
          >
            <div className="item-icon-box">
              <Download size={16} />
            </div>
            <span className="item-label">Download</span>
          </button>
          {workspaceCanWrite && (
            <>
              <button
                type="button"
                className="context-menu-item"
                onClick={() => {
                  setRenamingDoc(doc);
                  setRenameInputVal(doc.title);
                  setActiveMenuDocId(null);
                }}
              >
                <div className="item-icon-box">
                  <Pencil size={16} />
                </div>
                <span className="item-label">Rename</span>
              </button>
              <div className="context-menu-divider" />
              <button
                type="button"
                className="context-menu-item"
                onClick={() => {
                  setSharingDoc(doc);
                  setActiveMenuDocId(null);
                }}
              >
                <div className="item-icon-box">
                  <UserPlus size={16} />
                </div>
                <span className="item-label">Share</span>
                <ChevronRight size={14} className="item-chevron-right" />
              </button>
              <button
                type="button"
                className="context-menu-item"
                onClick={() => {
                  openDocumentAccessRules(doc);
                  setActiveMenuDocId(null);
                }}
              >
                <div className="item-icon-box">
                  <ShieldCheck size={16} />
                </div>
                <span className="item-label">Access rules</span>
              </button>
              <button type="button" className="context-menu-item" onClick={() => { openOrganizeForDoc(doc); setActiveMenuDocId(null); }}>
                <div className="item-icon-box">
                  <Folder size={16} />
                </div>
                <span className="item-label">Organize</span>
                <ChevronRight size={14} className="item-chevron-right" />
              </button>
            </>
          )}
          <button
            type="button"
            className="context-menu-item"
            onClick={() => {
              showToast(`"${doc.title}" · ${formatDocMetaLine(doc)} · ${doc.size}`, 'info');
              setActiveMenuDocId(null);
            }}
          >
            <div className="item-icon-box">
              <Info size={16} />
            </div>
            <span className="item-label">File information</span>
            <ChevronRight size={14} className="item-chevron-right" />
          </button>
          {workspaceCanWrite && (
            <>
              <div className="context-menu-divider" />
              <button
                type="button"
                className="context-menu-item"
                onClick={(e) => handleMoveDocumentToTrash(doc.id, doc.title, e)}
              >
                <div className="item-icon-box">
                  <Trash2 size={16} />
                </div>
                <span className="item-label">Move to trash</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function FolderOptionsMenu({
  folder,
  activeMenuFolderId,
  setActiveMenuFolderId,
  setActiveMenuDocId,
  showToast,
  workspaceCanWrite,
  setRenamingFolder,
  setRenameFolderInputVal,
  setSharingFolder,
  openFolderAccessRules,
  openOrganizeForFolder,
  documents,
  handleDeleteFolder,
}) {
  return (
    <div className="folder-menu-wrapper" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className="folder-more-btn"
        onClick={(e) => {
          e.stopPropagation();
          setActiveMenuFolderId(activeMenuFolderId === folder.id ? null : folder.id);
          setActiveMenuDocId(null);
        }}
        title="Folder options"
      >
        <MoreVertical size={16} />
      </button>
      {activeMenuFolderId === folder.id && (
        <div className="card-context-menu gdrive-ref-menu context-menu-drop-end">
          <button
            type="button"
            className="context-menu-item"
            onClick={() => {
              showToast(`Downloading folder "${folder.name}.zip"`, 'check-circle');
              setActiveMenuFolderId(null);
            }}
          >
            <div className="item-icon-box">
              <Download size={16} />
            </div>
            <span className="item-label">Download</span>
          </button>
          {workspaceCanWrite && (
            <>
              <button
                type="button"
                className="context-menu-item"
                onClick={() => {
                  setRenamingFolder(folder);
                  setRenameFolderInputVal(folder.name);
                  setActiveMenuFolderId(null);
                }}
              >
                <div className="item-icon-box">
                  <Pencil size={16} />
                </div>
                <span className="item-label">Rename</span>
                <span className="item-shortcut-tag">⌥⌘E</span>
              </button>
              <div className="context-menu-divider" />
              <button
                type="button"
                className="context-menu-item"
                onClick={() => {
                  setSharingFolder(folder);
                  setActiveMenuFolderId(null);
                }}
              >
                <div className="item-icon-box">
                  <UserPlus size={16} />
                </div>
                <span className="item-label">Share</span>
                <ChevronRight size={14} className="item-chevron-right" />
              </button>
              <button
                type="button"
                className="context-menu-item"
                onClick={() => {
                  openFolderAccessRules(folder);
                  setActiveMenuFolderId(null);
                }}
              >
                <div className="item-icon-box">
                  <ShieldCheck size={16} />
                </div>
                <span className="item-label">Access rules</span>
              </button>
              <button type="button" className="context-menu-item" onClick={() => openOrganizeForFolder(folder)}>
                <div className="item-icon-box">
                  <Folder size={16} />
                </div>
                <span className="item-label">Organize</span>
                <ChevronRight size={14} className="item-chevron-right" />
              </button>
            </>
          )}
          <button
            type="button"
            className="context-menu-item"
            onClick={() => {
              const count = documents.filter((d) => d.folderId === folder.id).length;
              showToast(`Folder "${folder.name}" contains ${count} document${count === 1 ? '' : 's'}`, 'info');
              setActiveMenuFolderId(null);
            }}
          >
            <div className="item-icon-box">
              <Info size={16} />
            </div>
            <span className="item-label">Folder information</span>
            <ChevronRight size={14} className="item-chevron-right" />
          </button>
          {workspaceCanWrite && (
            <>
              <div className="context-menu-divider" />
              <button
                type="button"
                className="context-menu-item"
                onClick={(e) => handleDeleteFolder(folder.id, folder.name, e)}
              >
                <div className="item-icon-box">
                  <Trash2 size={16} />
                </div>
                <span className="item-label">Move to trash</span>
                <span className="item-shortcut-tag">Delete</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
