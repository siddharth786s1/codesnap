-- Migration script for submission service optimizations

-- Add composite index for user_id + problem_id for faster lookups of user submissions for a problem
CREATE INDEX IF NOT EXISTS idx_submissions_user_problem ON submissions(user_id, problem_id);

-- Add index on language for language-specific lookups and statistics
CREATE INDEX IF NOT EXISTS idx_submissions_language ON submissions(language);

-- Add index on submitted_at for timestamp-based queries
CREATE INDEX IF NOT EXISTS idx_submissions_submitted_at ON submissions(submitted_at);

-- Add composite index for problem_id + status for quick filtering of successful solutions
CREATE INDEX IF NOT EXISTS idx_submissions_problem_status ON submissions(problem_id, status);

-- Add partial index for accepted submissions to optimize leaderboard queries
CREATE INDEX IF NOT EXISTS idx_accepted_submissions ON submissions(problem_id, (result_details_json->>'runtime_ms'))
WHERE status = 'accepted';

-- Add comment to document migration
COMMENT ON DATABASE codesnap IS 'Added performance indexes for submission service queries';
