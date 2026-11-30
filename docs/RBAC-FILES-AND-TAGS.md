# RBAC, file tags, and user-type visibility

How EduVault decides **who can see which files**.

**Betelgeuse (canonical spec):** `EduVault → RBAC files tags and user visibility` (standalone page, not the Task Tracker board). Board row *RABC for files per user type* is for tracking only.

## Summary

- **Today:** `user_type` (`admin`, `teacher`, `student`, `non_teaching_staff`) controls **workspace write** in the UI; D1 lists are not yet filtered per user.
- **Next:** Files carry **tags** (metadata + optional ACL); the **API** filters `GET /documents` and `GET /folders` using `user_type` and attributes such as **`class_grade`**.

## User types (account level)

| Type | Workspace (current UI) |
|------|-------------------------|
| `admin` | Full write; delete account; “View as” preview |
| `teacher` | Create sections/folders, upload, organize, section delete |
| `student` | Read-only workspace |
| `non_teaching_staff` | Read-only workspace |

Assigned from `user_directory` at signup (`schema.sql`). Not user-selectable.

## File tags (metadata)

Stored on `documents` (and aligned with UI filters):

| Field | Purpose |
|-------|---------|
| `institution` | School scope — must match user |
| `class_grade` | e.g. `grade-8` — primary student visibility rule (planned) |
| `subject`, `academic_year`, `timeline` | Discovery + future policy |
| `role` | Audience hint; migrate toward `resource_acl` |
| `section` | Class **division** (Section A), not vault section |
| `folder_id`, `vault_section_id` | Structure (where the file lives) |

**Vault sections** and **folders** are in `vault_sections` and `folders` (see `d1-migrate-vault-structure.sql`).

## Target server rules

1. Institution match  
2. Admin bypass (policy TBD)  
3. Explicit ACL on document / folder / section  
4. Inherited ACL from folder → section  
5. Attribute match (e.g. student ↔ `class_grade`)  
6. Default **deny**

Students example: only documents where `class_grade` equals the student’s grade (from roster/profile) unless ACL grants more.

## Planned tables

**User attributes (roster / profile):**

- `class_grade`, optional `class_division` on `user_directory` or `users`

**`resource_acl` (per-resource grants):**

- `resource_type`: `document` \| `folder` \| `vault_section`
- `resource_id`, `principal_type`, `principal_value`, `permission`

Enforcement belongs in `api/handler.js` on all read paths — not only React.

## Rollout (repo)

| Phase | Work |
|-------|------|
| 1 ✅ | D1 vault sections, folders, organize API (`feat/d1-vault-structure`) |
| 2 | Trash, rename persistence, single source of truth for doc load |
| 3 | Session auth on API |
| 4 | `class_grade` on roster; filtered GET lists |
| 5 | `resource_acl` |
| 6 | R2 file storage + signed URLs |

## Related files

- `schema.sql`, `api/handler.js`, `src/lib/api.js`
- `docs/PROJECT.md` — product overview
