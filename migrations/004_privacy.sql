ALTER TABLE inquiries ADD COLUMN consent_at timestamptz;
ALTER TABLE inquiries ADD COLUMN consent_version text;
CREATE TABLE inquiry_forwardings (id text PRIMARY KEY,inquiry_id text NOT NULL REFERENCES inquiries(id),actor_id text NOT NULL REFERENCES users(id),recipient_id text NOT NULL REFERENCES users(id),created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX inquiry_forwardings_inquiry_idx ON inquiry_forwardings(inquiry_id);
-- Preserve existing enquiries without inventing historical consent. New writes set consent explicitly.
