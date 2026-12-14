//go:build unit

package handler

import (
	"testing"

	"github.com/stretchr/testify/require"
)

func TestSupportConversationPublicFields(t *testing.T) {
	const answer = "429 表示请求受到限制。\n\n请检查剩余额度。"
	const full = answer + "\n\n来源：ToCreate《常见报错排查》429，current。"
	message := map[string]any{
		"role": "assistant", "content": full, "answer": full, "thread_id": "thread",
		"reply_to": "client", "replayed": true, "generation": map[string]any{"mode": "model"},
		"tool_events": []any{"search_knowledge"}, "evidence_action": "answer",
		"citations": []any{"common-errors.md"}, "supported_source_ids": []any{"chunk"},
	}
	require.Equal(t, map[string]any{"thread_id": "thread", "answer": answer, "replayed": true},
		publicSupportConversation(message, true))

	user := map[string]any{"role": "user", "content": "来源：我自己的日志", "client_message_id": "client"}
	thread := map[string]any{"turns": []any{user, message}, "thread_id": "thread"}
	require.Equal(t, map[string]any{"thread_id": "thread", "turns": []any{
		user, map[string]any{"role": "assistant", "content": answer, "reply_to": "client"},
	}}, publicSupportConversation(thread, false))
	require.Equal(t, full, message["content"])
}

func TestSupportConversationFallbackAndClarification(t *testing.T) {
	raw := map[string]any{"answer": "raw guide text", "generation": map[string]any{"mode": "fallback"}}
	require.NotContains(t, supportAnswer(raw, "answer"), "raw guide text")
	const clarification = "请说明错误来源：是客户端还是网关？"
	reply := map[string]any{"answer": clarification, "missing_information": []any{"客户端版本"}}
	require.Equal(t, reply, publicSupportConversation(reply, true))
	require.Equal(t, "Try again.", supportAnswer(map[string]any{"answer": "Try again.\n**Sources:**\n- guide.md"}, "answer"))
}
