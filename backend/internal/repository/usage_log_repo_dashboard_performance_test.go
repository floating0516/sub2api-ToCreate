package repository

import (
	"context"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/Wei-Shaw/sub2api/internal/pkg/usagestats"
	"github.com/stretchr/testify/require"
)

func TestGetStatsSummaryWithFiltersRunsOnlySummaryQuery(t *testing.T) {
	db, mock := newSQLMock(t)
	repo := &usageLogRepository{sql: db}
	start := time.Date(2026, 8, 1, 0, 0, 0, 0, time.UTC)
	end := start.Add(7 * 24 * time.Hour)

	mock.ExpectQuery("(?s)WITH scoped AS.*1 AS inbound_grouped.*1 AS upstream_grouped.*NULL::text AS inbound_endpoint.*NULL::text AS upstream_endpoint.*GROUP BY GROUPING SETS \\(\\s*\\(\\)\\s*\\)").
		WithArgs(int64(42), start, end).
		WillReturnRows(sqlmock.NewRows([]string{
			"inbound_grouped",
			"upstream_grouped",
			"inbound_endpoint",
			"upstream_endpoint",
			"requests",
			"input_tokens",
			"output_tokens",
			"cache_creation_tokens",
			"cache_read_tokens",
			"cost",
			"actual_cost",
			"account_cost",
			"avg_duration_ms",
		}).AddRow(1, 1, nil, nil, 12, 100, 50, 10, 15, 1.5, 1.2, 0.8, 240.0))

	stats, err := repo.GetStatsSummaryWithFilters(context.Background(), usagestats.UsageLogFilters{
		UserID:    42,
		StartTime: &start,
		EndTime:   &end,
	})
	require.NoError(t, err)
	require.Equal(t, int64(175), stats.TotalTokens)
	require.Nil(t, stats.Endpoints)
	require.Nil(t, stats.UpstreamEndpoints)
	require.Nil(t, stats.EndpointPaths)
	require.NoError(t, mock.ExpectationsWereMet())
}

func TestGetUserDashboardSummaryStatsReturnsLifetimeOverview(t *testing.T) {
	db, mock := newSQLMock(t)
	repo := &usageLogRepository{sql: db}
	todayStart := time.Date(2026, 8, 9, 0, 0, 0, 0, time.FixedZone("Asia/Shanghai", 8*60*60))

	since := todayStart.AddDate(0, -4, 0)
	mock.ExpectQuery(`(?s)WITH live AS.*AS today_actual_cost.*UNION ALL.*FROM user_usage_archive WHERE user_id = \$1.*CROSS JOIN live`).
		WithArgs(int64(42), sqlmock.AnyArg(), todayStart).
		WillReturnRows(sqlmock.NewRows([]string{
			"first_used_at",
			"total_requests",
			"total_input_tokens",
			"total_output_tokens",
			"total_cache_creation_tokens",
			"total_cache_read_tokens",
			"total_cost",
			"total_actual_cost",
			"average_duration_ms",
			"today_requests",
			"today_input_tokens",
			"today_output_tokens",
			"today_cache_creation_tokens",
			"today_cache_read_tokens",
			"today_cost",
			"today_actual_cost",
			"recent_requests",
			"recent_tokens",
			"first_day",
			"missing_requests",
		}).AddRow(todayStart, 232, 600000, 300000, 50000, 37654, 15.5, 12.25, 820.5, 30, 4000, 2000, 20, 10, 2, 1.75, 25, 5000, since, 8))

	stats, err := repo.GetUserDashboardSummaryStats(context.Background(), 42, todayStart)
	require.NoError(t, err)
	require.Equal(t, &since, stats.UsageSince)
	require.Equal(t, int64(8), stats.MissingRequests)
	require.Equal(t, int64(6030), stats.TodayTokens)
	require.Equal(t, int64(987654), stats.TotalTokens)
	require.Equal(t, int64(240), stats.TotalRequests)
	require.Equal(t, int64(600000), stats.TotalInputTokens)
	require.Equal(t, int64(300000), stats.TotalOutputTokens)
	require.Equal(t, int64(87654), stats.TotalCacheCreationTokens+stats.TotalCacheReadTokens)
	require.InDelta(t, 12.25, stats.TotalActualCost, 0.000001)
	require.InDelta(t, 1.75, stats.TodayActualCost, 0.000001)
	require.InDelta(t, 820.5, stats.AverageDurationMs, 0.000001)
	require.Equal(t, int64(5), stats.Rpm)
	require.Equal(t, int64(1000), stats.Tpm)
	require.Empty(t, stats.ByPlatform)
	require.NoError(t, mock.ExpectationsWereMet())
}

func TestGetUserModelUsageTrendReturnsRankedSeriesFromOneQuery(t *testing.T) {
	db, mock := newSQLMock(t)
	repo := &usageLogRepository{sql: db}
	start := time.Date(2026, 8, 1, 0, 0, 0, 0, time.UTC)
	end := start.Add(7 * 24 * time.Hour)

	mock.ExpectQuery("WITH filtered AS").
		WithArgs(int64(42), start, end, 8, "UTC").
		WillReturnRows(sqlmock.NewRows([]string{
			"date",
			"model",
			"rank",
			"requests",
			"total_tokens",
		}).
			AddRow("2026-08-01", "gpt-5.6-sol", 1, 10, 1000).
			AddRow("2026-08-01", "claude-opus-4-8", 2, 4, 300))

	trend, err := repo.GetUserModelUsageTrend(context.Background(), 42, start, end, "day", 8)
	require.NoError(t, err)
	require.Len(t, trend, 2)
	require.Equal(t, "gpt-5.6-sol", trend[0].Model)
	require.Equal(t, 1, trend[0].Rank)
	require.Equal(t, int64(300), trend[1].TotalTokens)
	require.NoError(t, mock.ExpectationsWereMet())
}
