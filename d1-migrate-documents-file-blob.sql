-- File bytes in D1 instead of R2 (handler cap 2 MB per Cloudflare D1 row limit).
ALTER TABLE documents ADD COLUMN file_blob BLOB;