SET LOCAL lock_timeout = '3s';

-- Disjoint from live logs. Historical billing days use the site's Shanghai
-- calendar, including days for which only a request count survived.
CREATE TABLE IF NOT EXISTS user_usage_daily_archive (
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    usage_day DATE NOT NULL,
    requests BIGINT NOT NULL CHECK (requests > 0),
    missing_requests BIGINT NOT NULL DEFAULT 0 CHECK (missing_requests BETWEEN 0 AND requests),
    input_tokens BIGINT NOT NULL,
    output_tokens BIGINT NOT NULL,
    cache_creation_tokens BIGINT NOT NULL,
    cache_read_tokens BIGINT NOT NULL,
    total_cost NUMERIC NOT NULL,
    actual_cost NUMERIC NOT NULL,
    PRIMARY KEY (user_id, usage_day)
);

CREATE OR REPLACE FUNCTION archive_deleted_user_activity()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO user_usage_daily_archive AS a (
        user_id, usage_day, requests, input_tokens, output_tokens,
        cache_creation_tokens, cache_read_tokens, total_cost, actual_cost
    )
    SELECT l.user_id, (l.created_at AT TIME ZONE 'Asia/Shanghai')::date, COUNT(*),
           SUM(l.input_tokens), SUM(l.output_tokens), SUM(l.cache_creation_tokens),
           SUM(l.cache_read_tokens), SUM(l.total_cost), SUM(l.actual_cost)
    FROM deleted_usage l JOIN users u ON u.id = l.user_id
    GROUP BY 1, 2 ORDER BY 1, 2
    ON CONFLICT (user_id, usage_day) DO UPDATE SET
        requests = a.requests + EXCLUDED.requests,
        input_tokens = a.input_tokens + EXCLUDED.input_tokens,
        output_tokens = a.output_tokens + EXCLUDED.output_tokens,
        cache_creation_tokens = a.cache_creation_tokens + EXCLUDED.cache_creation_tokens,
        cache_read_tokens = a.cache_read_tokens + EXCLUDED.cache_read_tokens,
        total_cost = a.total_cost + EXCLUDED.total_cost,
        actual_cost = a.actual_cost + EXCLUDED.actual_cost;
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS archive_deleted_user_activity ON usage_logs;
CREATE TRIGGER archive_deleted_user_activity
    AFTER DELETE ON usage_logs
    REFERENCING OLD TABLE AS deleted_usage
    FOR EACH STATEMENT EXECUTE FUNCTION archive_deleted_user_activity();
