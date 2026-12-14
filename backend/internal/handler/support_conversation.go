package handler

import (
	"regexp"
	"strings"
)

// Agent responses include private retrieval records. Project both live replies
// and persisted turns onto the same customer-facing fields.
func publicSupportConversation(payload any, chat bool) any {
	data, ok := payload.(map[string]any)
	if !ok {
		return nil
	}
	out := supportFields(data, "thread_id", "status", "ticket_id", "ticket_draft", "updated_at", "replayed", "missing_information", "next_action", "ticket_validation")
	if chat {
		out["answer"] = supportAnswer(data, "answer")
		return out
	}

	turns, _ := data["turns"].([]any)
	visible := make([]any, 0, len(turns))
	for _, raw := range turns {
		turn, _ := raw.(map[string]any)
		switch turn["role"] {
		case "user":
			visible = append(visible, supportFields(turn, "role", "content", "created_at", "client_message_id"))
		case "assistant":
			reply := supportFields(turn, "role", "created_at", "reply_to", "missing_information")
			reply["content"] = supportAnswer(turn, "content")
			visible = append(visible, reply)
		}
	}
	out["turns"] = visible
	return out
}

func supportFields(src map[string]any, keys ...string) map[string]any {
	out := make(map[string]any, len(keys))
	for _, key := range keys {
		if value, ok := src[key]; ok {
			out[key] = value
		}
	}
	return out
}

// Earlier models appended a citation footer to the answer itself.
var supportSourceHeading = regexp.MustCompile(`(?im)^[ \t>*#_-]*(?:来源|资料来源|文档来源|参考来源|参考资料|参考文档|检索来源|引用来源|引用文档|sources?|references?)[ \t*_]*[:：]`)

func supportAnswer(turn map[string]any, field string) string {
	const unavailable = "暂时无法生成回答，请稍后重试，或提交工单联系人工客服。"
	text, _ := turn[field].(string)
	generation, _ := turn["generation"].(map[string]any)
	// A failed model call returns verbatim knowledge base chunks, not a reply.
	if generation["mode"] == "fallback" || strings.HasPrefix(text, "AI 暂时未能完成回答，以下为知识库原文参考") ||
		strings.HasPrefix(text, "本日 AI 问答用量已达上限，以下为知识库原文参考") {
		return unavailable
	}
	if loc := supportSourceHeading.FindStringIndex(text); loc != nil {
		text = strings.TrimSpace(text[:loc[0]])
	}
	if strings.TrimSpace(text) == "" {
		return unavailable
	}
	return text
}
