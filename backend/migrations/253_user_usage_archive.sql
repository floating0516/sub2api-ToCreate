SET LOCAL lock_timeout = '5s';

-- Only deleted detail rows enter this archive. Existing live rows need no backfill.
CREATE TABLE IF NOT EXISTS user_usage_archive (
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    platform TEXT NOT NULL,
    first_used_at TIMESTAMPTZ NOT NULL,
    requests BIGINT NOT NULL,
    input_tokens BIGINT NOT NULL,
    output_tokens BIGINT NOT NULL,
    cache_creation_tokens BIGINT NOT NULL,
    cache_read_tokens BIGINT NOT NULL,
    total_cost NUMERIC NOT NULL,
    actual_cost NUMERIC NOT NULL,
    duration_sum BIGINT NOT NULL,
    duration_count BIGINT NOT NULL,
    paid_requests BIGINT NOT NULL,
    paid_tokens BIGINT NOT NULL,
    paid_cost NUMERIC NOT NULL,
    PRIMARY KEY (user_id, platform)
);

CREATE OR REPLACE FUNCTION archive_deleted_user_usage()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    -- Match usageLogEffectivePlatformExpr and the paid-only platform breakdown.
    -- The inner join excludes cascades from hard-deleted users.
    INSERT INTO user_usage_archive AS prev (
        user_id, platform, first_used_at, requests,
        input_tokens, output_tokens, cache_creation_tokens, cache_read_tokens,
        total_cost, actual_cost, duration_sum, duration_count,
        paid_requests, paid_tokens, paid_cost
    )
    SELECT ul.user_id,
           COALESCE(CASE WHEN g.platform = 'composite' THEN a.platform
                         ELSE COALESCE(NULLIF(g.platform, ''), a.platform) END, ''),
           MIN(ul.created_at), COUNT(*),
           SUM(ul.input_tokens), SUM(ul.output_tokens), SUM(ul.cache_creation_tokens), SUM(ul.cache_read_tokens),
           SUM(ul.total_cost), SUM(ul.actual_cost), COALESCE(SUM(ul.duration_ms), 0), COUNT(ul.duration_ms),
           COUNT(*) FILTER (WHERE ul.actual_cost > 0),
           COALESCE(SUM(ul.input_tokens::bigint + ul.output_tokens + ul.cache_creation_tokens + ul.cache_read_tokens)
                    FILTER (WHERE ul.actual_cost > 0), 0),
           COALESCE(SUM(ul.actual_cost) FILTER (WHERE ul.actual_cost > 0), 0)
    FROM deleted_usage ul
    JOIN users u ON u.id = ul.user_id
    LEFT JOIN groups g ON g.id = ul.group_id
    LEFT JOIN accounts a ON a.id = ul.account_id
    GROUP BY 1, 2
    ORDER BY 1, 2
    ON CONFLICT (user_id, platform) DO UPDATE SET
        first_used_at = LEAST(prev.first_used_at, EXCLUDED.first_used_at),
        requests = prev.requests + EXCLUDED.requests,
        input_tokens = prev.input_tokens + EXCLUDED.input_tokens,
        output_tokens = prev.output_tokens + EXCLUDED.output_tokens,
        cache_creation_tokens = prev.cache_creation_tokens + EXCLUDED.cache_creation_tokens,
        cache_read_tokens = prev.cache_read_tokens + EXCLUDED.cache_read_tokens,
        total_cost = prev.total_cost + EXCLUDED.total_cost,
        actual_cost = prev.actual_cost + EXCLUDED.actual_cost,
        duration_sum = prev.duration_sum + EXCLUDED.duration_sum,
        duration_count = prev.duration_count + EXCLUDED.duration_count,
        paid_requests = prev.paid_requests + EXCLUDED.paid_requests,
        paid_tokens = prev.paid_tokens + EXCLUDED.paid_tokens,
        paid_cost = prev.paid_cost + EXCLUDED.paid_cost;
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS archive_deleted_user_usage ON usage_logs;
CREATE TRIGGER archive_deleted_user_usage
    AFTER DELETE ON usage_logs
    REFERENCING OLD TABLE AS deleted_usage
    FOR EACH STATEMENT EXECUTE FUNCTION archive_deleted_user_usage();
