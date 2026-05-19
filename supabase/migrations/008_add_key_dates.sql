-- Add key_dates column to analyses table (moved from metadata)
ALTER TABLE analyses ADD COLUMN IF NOT EXISTS key_dates JSONB DEFAULT '[]';

-- Also add best_practice_comparisons if not exists (ensure all fields are present)
ALTER TABLE analyses ADD COLUMN IF NOT EXISTS best_practice_comparisons JSONB DEFAULT '[]';

-- Clean up metadata column (keep for backwards compatibility)
-- ALTER TABLE analyses DROP COLUMN IF EXISTS metadata;