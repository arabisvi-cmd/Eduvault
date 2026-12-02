import { describe, expect, it } from 'vitest';
import {
  formatDocumentAccessSummary,
  formatFolderAccessSummary,
} from './folderAccessSummary';

describe('formatFolderAccessSummary', () => {
  it('shows Students only when student role and class grades are set', () => {
    const label = formatFolderAccessSummary({
      accessRules: { roles: ['student'], class_grades: ['class-1'] },
    });
    expect(label).toBe('Students');
    expect(label).not.toMatch(/Class/i);
  });

  it('shows Students when only class grades restrict access', () => {
    expect(
      formatFolderAccessSummary({
        accessRules: { roles: [], class_grades: ['class-1'] },
      }),
    ).toBe('Students');
  });
});

describe('formatDocumentAccessSummary', () => {
  it('uses ACL rules like folders', () => {
    expect(
      formatDocumentAccessSummary({
        accessRules: { roles: ['student'], class_grades: ['class-10'] },
      }),
    ).toBe('Students');
  });

  it('falls back to legacy role when ACL is empty', () => {
    expect(formatDocumentAccessSummary({ role: 'students' })).toBe('Students');
  });
});