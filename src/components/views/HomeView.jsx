import React from 'react';
import {
  Search,
  ArrowRight,
  Filter,
  School,
  Calendar,
  Users,
  BookOpen,
  Clock,
  UploadCloud,
  FolderOpen,
  CheckCircle,
  Circle,
} from 'lucide-react';
import { WORKSPACE_CLASS_FILTER_OPTIONS } from '../../constants/vault';

export function HomeView({
  searchQuery,
  setSearchQuery,
  requireAuth,
  openWorkspace,
  scrollToRoadmap,
  getBreadcrumb,
  filterInst,
  setFilterInst,
  filterYear,
  setFilterYear,
  filterClass,
  setFilterClass,
  filterSubject,
  setFilterSubject,
  filterTimeline,
  setFilterTimeline,
  clearDocumentFilters,
  documentFiltersAreActive,
  fileInputRef,
  documents,
  setDocuments,
  showToast,
  filteredDocs,
  formatDocMetaLine,
}) {
  return (
    <>
      <section id="concept" className="hero-section">
        <div className="container">
          <h1 className="hero-title">Secure Workspace for <span className="gradient-text">Academic Documents</span></h1>
          <p className="hero-subtitle">
            One school library for classwork, lab sheets, and administrative circulars—organized by institution, academic year, class, subject, and term.
          </p>

          <div className="hero-search-wrapper">
            <div className="search-box hero-search-box">
              <Search />
              <input
                type="text"
                data-testid="hero-search-input"
                placeholder="Quickly search files (e.g. Physics, Lab Report)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => { if (requireAuth()) document.getElementById('workspace')?.scrollIntoView({ behavior: 'smooth' }); }}
              />
            </div>
          </div>

          <div className="hero-buttons">
            <button className="btn btn-primary btn-lg" onClick={openWorkspace}>
              <span>Launch EduVault Workspace</span>
              <ArrowRight size={18} />
            </button>
            <button className="btn btn-secondary btn-lg" onClick={scrollToRoadmap}>
              <span>View R&D Roadmap</span>
            </button>
          </div>
        </div>
      </section>

      <section id="workspace" className="workspace-section">
        <div className="container">
          <div className="section-header">
            <h2>Interactive Workspace Preview</h2>
            <p>Experience how EduVault structures files organically by institution, year, class, subject, and timeline.</p>
            <p className="demo-context-line" data-testid="home-demo-context">{getBreadcrumb()}</p>
          </div>

          <div className="workspace-card">
            <aside className="workspace-sidebar">
              <div className="sidebar-header">
                <Filter />
                <span>Filter Documents</span>
              </div>
              <div className="filter-group">
                <label><School /> Institution</label>
                <select value={filterInst} onChange={(e) => setFilterInst(e.target.value)}>
                  <option value="all">All Institutions</option>
                  <option value="inst-1">St. Xavier High School</option>
                  <option value="inst-2">Cambridge Global Academy</option>
                </select>
              </div>
              <div className="filter-group">
                <label><Calendar /> Academic Year</label>
                <select value={filterYear} onChange={(e) => setFilterYear(e.target.value)}>
                  <option value="2026-2027">2026 - 2027 (Current)</option>
                  <option value="2025-2026">2025 - 2026</option>
                </select>
              </div>
              <div className="filter-group">
                <label><Users /> Class</label>
                <select value={filterClass} onChange={(e) => setFilterClass(e.target.value)} aria-label="Class">
                  <option value="all">All classes</option>
                  {WORKSPACE_CLASS_FILTER_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
              <div className="filter-group">
                <label><BookOpen /> Subject</label>
                <select value={filterSubject} onChange={(e) => setFilterSubject(e.target.value)}>
                  <option value="all">All Subjects</option>
                  <option value="physics">Physics</option>
                  <option value="mathematics">Mathematics</option>
                  <option value="chemistry">Chemistry</option>
                  <option value="biology">Biology</option>
                  <option value="english">English Literature</option>
                </select>
              </div>
              <div className="filter-group">
                <label><Clock /> Timeline / Term</label>
                <select value={filterTimeline} onChange={(e) => setFilterTimeline(e.target.value)}>
                  <option value="all">All Terms</option>
                  <option value="term-1">Term 1 (Mid-Term)</option>
                  <option value="term-2">Term 2 (Finals)</option>
                </select>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm clear-filters-btn"
                onClick={clearDocumentFilters}
                disabled={!documentFiltersAreActive}
              >
                Clear filters
              </button>
            </aside>

            <div className="workspace-main">
              <div className="workspace-top-bar">
                <div className="search-box">
                  <Search />
                  <input
                    type="text"
                    placeholder="Search resources, assignments, exams..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <div className="upload-zone-wrapper">
                  <button type="button" className="btn btn-primary" onClick={() => { if (requireAuth()) fileInputRef.current?.click(); }}>
                    <UploadCloud />
                    <span>Upload Document</span>
                  </button>
                  <input
                    type="file"
                    ref={fileInputRef}
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      if (!requireAuth()) {
                        e.target.value = null;
                        return;
                      }
                      const file = e.target.files[0];
                      if (!file) return;
                      const newDoc = {
                        id: documents.length + 1,
                        title: file.name.replace(/\.[^/.]+$/, ''),
                        institution: filterInst === 'all' ? 'inst-1' : filterInst,
                        year: filterYear === 'all' ? '2026-2027' : filterYear,
                        class: filterClass === 'all' ? 'class-10' : filterClass,
                        subject: filterSubject === 'all' ? 'physics' : filterSubject,
                        timeline: filterTimeline === 'all' ? 'term-1' : filterTimeline,
                        type: 'pdf',
                        size: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
                        date: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
                      };
                      setDocuments([newDoc, ...documents]);
                      showToast(`Uploaded "${newDoc.title}"`, 'check-circle');
                    }}
                  />
                </div>
              </div>

              <div className="workspace-breadcrumb">
                <span className="breadcrumb-text">{getBreadcrumb()}</span>
                <span className="items-count">{filteredDocs.length} item{filteredDocs.length === 1 ? '' : 's'} found</span>
              </div>

              <div className="documents-grid">
                {filteredDocs.length === 0 ? (
                  <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '3rem 0', color: 'var(--text-secondary)' }}>
                    <FolderOpen style={{ width: 48, height: 48, marginBottom: '1rem', opacity: 0.5 }} />
                    <p>No documents match the selected filters or search query.</p>
                  </div>
                ) : (
                  filteredDocs.map((doc) => (
                    <div key={doc.id} className="doc-card" onClick={() => { if (requireAuth()) showToast(`Opening: ${doc.title}`); }}>
                      <div className="doc-title" title={doc.title}>{doc.title}</div>
                      <div className="doc-details">
                        <span className="doc-tag">{formatDocMetaLine(doc)}</span>
                        <span className="doc-tag">{doc.type.toUpperCase()}</span>
                        <span>{doc.size}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="roadmap" className="roadmap-section">
        <div className="container">
          <div className="section-header">
            <h2>Features</h2>
          </div>

          <div className="roadmap-timeline">
            <div className="roadmap-item active">
              <div className="roadmap-card">
                <h3>Architecture & Multi-Tenancy</h3>
                <p>Isolate each school’s data and tie every file to year, class, and institution metadata.</p>
                <ul className="phase-bullets">
                  <li><CheckCircle className="check" size={16} /> <span>Multi-tenant data partition layouts</span></li>
                  <li><CheckCircle className="check" size={16} /> <span>Structured folder mapping schemas</span></li>
                  <li><Circle className="pending" size={16} /> <span>Real-time access policy engines</span></li>
                </ul>
              </div>
            </div>

            <div className="roadmap-item">
              <div className="roadmap-card">
                <h3>Identity & Granular Access</h3>
                <p>Teachers publish, admins audit, and families see only the terms they are allowed to view.</p>
                <ul className="phase-bullets">
                  <li><Circle className="pending" size={16} /> <span>Granular role-based access control (RBAC)</span></li>
                  <li><Circle className="pending" size={16} /> <span>Single-sign-on (SSO) for schools</span></li>
                  <li><Circle className="pending" size={16} /> <span>Expiring download token generator</span></li>
                </ul>
              </div>
            </div>

            <div className="roadmap-item">
              <div className="roadmap-card">
                <h3>Distributed File Store & CDN</h3>
                <p>Store scans, exam papers, and video lessons with fast downloads from the edge.</p>
                <ul className="phase-bullets">
                  <li><Circle className="pending" size={16} /> <span>High-performance object storage bindings</span></li>
                  <li><Circle className="pending" size={16} /> <span>Edge caching for resource downloads</span></li>
                  <li><Circle className="pending" size={16} /> <span>Automatic mobile file optimization</span></li>
                </ul>
              </div>
            </div>

            <div className="roadmap-item">
              <div className="roadmap-card">
                <h3>AI Auto-Categorization & Search</h3>
                <p>OCR and semantic search auto-tag uploads into the right class and term.</p>
                <ul className="phase-bullets">
                  <li><Circle className="pending" size={16} /> <span>Intelligent PDF OCR extraction</span></li>
                  <li><Circle className="pending" size={16} /> <span>Auto-tagging suggestions based on contents</span></li>
                  <li><Circle className="pending" size={16} /> <span>Natural Language query interface</span></li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
