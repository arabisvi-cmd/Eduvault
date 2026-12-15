import React from 'react';
import { WORKSPACE_CLASS_FILTER_OPTIONS } from '../../constants/vault';

export function AcademicFilterSelects({
  className = '',
  categoryTriggerLabels = false,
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
}) {
  const wrapCategorySelect = (label, select) =>
    categoryTriggerLabels ? (
      <div className="academic-filter-select category-label-mode">
        <span className="academic-filter-category-label">{label}</span>
        {select}
      </div>
    ) : (
      select
    );

  return (
    <div className={`academic-filter-row ${className}`.trim()}>
      {wrapCategorySelect(
        'Institution',
        <select value={filterInst} onChange={(e) => setFilterInst(e.target.value)} aria-label="Institution">
          <option value="all">All Institutions</option>
          <option value="inst-1">St. Xavier High School</option>
          <option value="inst-2">Cambridge Global Academy</option>
        </select>
      )}
      <select value={filterYear} onChange={(e) => setFilterYear(e.target.value)} aria-label="Academic Year">
        <option value="2026-2027">2026 - 2027</option>
        <option value="2025-2026">2025 - 2026</option>
      </select>
      {wrapCategorySelect(
        'Class',
        <select value={filterClass} onChange={(e) => setFilterClass(e.target.value)} aria-label="Class">
          <option value="all">All classes</option>
          {WORKSPACE_CLASS_FILTER_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      )}
      {wrapCategorySelect(
        'Subject',
        <select value={filterSubject} onChange={(e) => setFilterSubject(e.target.value)} aria-label="Subject">
          <option value="all">All Subjects</option>
          <option value="physics">Physics</option>
          <option value="mathematics">Mathematics</option>
          <option value="chemistry">Chemistry</option>
          <option value="biology">Biology</option>
          <option value="english">English</option>
        </select>
      )}
      {wrapCategorySelect(
        'Term',
        <select value={filterTimeline} onChange={(e) => setFilterTimeline(e.target.value)} aria-label="Term">
          <option value="all">All Terms</option>
          <option value="term-1">Term 1</option>
          <option value="term-2">Term 2</option>
        </select>
      )}
    </div>
  );
}
