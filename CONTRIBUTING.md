# EduVault Team Git Workflow

## Branching Strategy
- `main`: Production-ready code. Protected; merge via Pull Request only.
- `dev`: Integration branch for completed features before promoting to `main`.
- Feature/fix branches: Branch from `main` (or `dev`) using:
  - `feat/<short-task-name>` (e.g. `feat/starred-page`)
  - `fix/<short-bug-name>` (e.g. `fix/filters-search`)
  - `refactor/<scope>` (e.g. `refactor/modular-architecture`)

## Workflow
1. Pick a task from **Betelgeuse Task Tracker** and move it to **In progress**.
2. Create a branch: `git checkout -b feat/<task-name>`
3. Make small, focused commits (`feat: ...`, `fix: ...`, `refactor: ...`).
4. Run `npm test` and `npm run build` locally before pushing.
5. Open a Pull Request using the PR template and link the Betelgeuse task.
6. After review and green CI, squash-merge into `main` and mark the Betelgeuse task **Done**.
