-- Soft-delete support for workspace trash (folders).
ALTER TABLE folders ADD COLUMN deleted_at DATETIME;

CREATE INDEX IF NOT EXISTS idx_folders_deleted_at ON folders(deleted_at);