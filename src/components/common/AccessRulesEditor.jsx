import React from 'react';
import { ACL_ROLE_OPTIONS, ACL_CLASS_OPTIONS } from '../../constants/vault';

export function AccessRulesEditor({ rules, onChange }) {
  const toggleRole = (roleId) => {
    const nextRoles = rules.roles.includes(roleId)
      ? rules.roles.filter((r) => r !== roleId)
      : [...rules.roles, roleId];
    const nextGrades = nextRoles.includes('student') ? rules.class_grades : [];
    onChange({ roles: nextRoles, class_grades: nextGrades });
  };

  const toggleClass = (classValue) => {
    const next = rules.class_grades.includes(classValue)
      ? rules.class_grades.filter((g) => g !== classValue)
      : [...rules.class_grades, classValue];
    onChange({ ...rules, class_grades: next });
  };

  const studentOn = rules.roles.includes('student');

  return (
    <div className="share-modal-body">
      <p className="filter-select-small" style={{ marginBottom: '0.75rem' }}>Who can access this file</p>
      <div className="access-rules-role-grid">
        {ACL_ROLE_OPTIONS.map((opt) => (
          <label key={opt.id} className="context-menu-item access-rules-role-option">
            <input type="checkbox" checked={rules.roles.includes(opt.id)} onChange={() => toggleRole(opt.id)} />
            <span>{opt.label}</span>
          </label>
        ))}
      </div>
      {studentOn && (
        <>
          <div className="context-menu-divider" />
          <p className="filter-select-small" style={{ marginBottom: '0.5rem' }}>Classes (students)</p>
          <div className="access-rules-class-grid">
            {ACL_CLASS_OPTIONS.map((opt) => (
              <label key={opt.value} className="context-menu-item access-rules-class-option">
                <input type="checkbox" checked={rules.class_grades.includes(opt.value)} onChange={() => toggleClass(opt.value)} />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
