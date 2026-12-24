-- Leads: a spam flag and a link to the quotation made from the lead. Website messages: a "spam" status.
-- Safe to run more than once. The app still works before this runs (the new buttons just can't save).

-- Spam leads drop out of the lead list, board, stats and follow-ups; a "Spam" filter shows them.
ALTER TABLE leads ADD COLUMN IF NOT EXISTS is_spam BOOLEAN NOT NULL DEFAULT false;

-- The quotation created from this lead ("View quotation"). Deleting that quotation clears the link.
ALTER TABLE leads ADD COLUMN IF NOT EXISTS quotation_id UUID REFERENCES quotations(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS leads_quotation_id_idx ON leads(quotation_id) WHERE quotation_id IS NOT NULL;

-- Website contact messages can be marked spam (not counted as new, so no blue dot).
ALTER TABLE contact_messages DROP CONSTRAINT IF EXISTS contact_messages_status_check;
ALTER TABLE contact_messages ADD CONSTRAINT contact_messages_status_check
  CHECK (status IN ('new', 'replied', 'closed', 'spam'));
