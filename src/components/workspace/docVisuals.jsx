import React from 'react';
import { Image, Film, Archive, FileSpreadsheet, FileText, FileCode } from 'lucide-react';
import { api } from '../../lib/api';

export function getDocTypeIcon(type) {
  switch (type) {
    case 'image':
      return (
        <div className="gdrive-doc-icon-badge img-badge">
          <Image size={15} />
        </div>
      );
    case 'video':
      return (
        <div className="gdrive-doc-icon-badge video-badge">
          <Film size={15} />
        </div>
      );
    case 'zip':
      return (
        <div className="gdrive-doc-icon-badge zip-badge">
          <Archive size={15} />
        </div>
      );
    case 'xlsx':
      return (
        <div className="gdrive-doc-icon-badge sheet-badge">
          <FileSpreadsheet size={15} />
        </div>
      );
    case 'doc':
      return (
        <div className="gdrive-doc-icon-badge doc-badge">
          <FileText size={15} />
        </div>
      );
    case 'code':
      return (
        <div className="gdrive-doc-icon-badge code-badge">
          <FileCode size={15} />
        </div>
      );
    default:
      return (
        <div className="gdrive-doc-icon-badge pdf-badge">
          <FileText size={15} />
        </div>
      );
  }
}

export function renderCardThumbnail(doc) {
  const subjectCaps = doc.subject.charAt(0).toUpperCase() + doc.subject.slice(1);
  switch (doc.previewType) {
    case 'image-preview': {
      const src = doc.hasStorage ? api.documents.downloadUrl(doc.id) : null;
      return (
        <div className="thumb-preview image-file-thumb">
          {src ? (
            <img
              src={src}
              alt=""
              loading="lazy"
              draggable={false}
              onError={(e) => {
                e.currentTarget.hidden = true;
              }}
            />
          ) : null}
        </div>
      );
    }
    case 'diagram-preview':
      return (
        <div className="thumb-preview diagram-thumb">
          <div className="thumb-doc-caption" title={doc.title}>{doc.title}</div>
          <div className="diagram-body">
            <div className="diagram-labels"><div className="diag-line"></div><div className="diag-line short"></div></div>
          </div>
        </div>
      );
    case 'code-preview':
      return (
        <div className="thumb-preview ipynb-thumb">
          <div className="code-header"><div className="jupyter-dot"></div><span>{subjectCaps}</span></div>
          <div className="thumb-doc-caption" title={doc.title}>{doc.title}</div>
          <div className="code-box"><code>function binarySearch(arr, t) {'{ ... }'}</code></div>
        </div>
      );
    case 'agreement-preview':
      return (
        <div className="thumb-preview agreement-thumb">
          <div className="doc-page">
            <div className="doc-h1">{doc.title}</div>
            <div className="thumb-meta-tag">{subjectCaps}</div>
            <div className="doc-p"></div><div className="doc-p short"></div><div className="doc-sign-line"></div>
          </div>
        </div>
      );
    case 'sheet-preview':
      return (
        <div className="thumb-preview sheet-thumb">
          <div className="thumb-doc-caption sheet-caption" title={doc.title}>{doc.title}</div>
          <div className="thumb-meta-tag">{subjectCaps}</div>
          <table className="mini-sheet">
            <thead><tr><th>ID</th><th>Student</th><th>Score</th><th>Grade</th></tr></thead>
            <tbody><tr><td>101</td><td>Alice M.</td><td>94%</td><td>A</td></tr><tr><td>102</td><td>Bob K.</td><td>88%</td><td>B+</td></tr></tbody>
          </table>
        </div>
      );
    case 'doc-text':
    case 'pdf-text':
    default:
      return (
        <div className="thumb-preview pdf-doc-thumb">
          <div className="doc-page">
            <div className="doc-h1">{doc.title}</div>
            <div className="thumb-meta-tag">{subjectCaps}</div>
            <div className="doc-p"></div><div className="doc-p short"></div>
            <div className="doc-p"></div><div className="doc-p mini"></div>
          </div>
        </div>
      );
  }
}

export function formatDocMetaLine(doc) {
  const sub = doc.subject.charAt(0).toUpperCase() + doc.subject.slice(1);
  const term = doc.timeline === 'term-1' ? 'Term 1' : doc.timeline === 'term-2' ? 'Term 2' : doc.timeline;
  return `${sub} · ${term}`;
}
