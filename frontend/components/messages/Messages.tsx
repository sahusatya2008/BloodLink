"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MessageCircle, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Alert, EmptyState, ErrorState, LoadingState } from "@/components/ui/Primitives";
import { FieldTextarea } from "@/components/ui/Fields";
import { api, errorMessage, keys } from "@/lib/api";
import { MESSAGING_WS_URL as WS_URL } from "@/lib/constants";
import { useConversation, useConversations } from "@/lib/hooks";
import { messageSchema, type MessageValues } from "@/lib/schemas";
import { formatDateTime } from "@/lib/utils";
import { useAuth } from "@/providers/AppProviders";

/**
 * Messaging transport: REST polling (see hooks.ts). A WebSocket gateway URL can
 * be supplied via NEXT_PUBLIC_WS_URL when realtime delivery is enabled later.
 */
export function Messages() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<string | null>(null);
  const conversations = useConversations();
  const thread = useConversation(selected || "", Boolean(selected));
  const [notice, setNotice] = useState("");
  const lastMessageId = thread.data?.at(-1)?.id;

  // Mark incoming messages as read whenever a thread is opened or grows.
  // Best-effort: a read-receipt failure must never break messaging.
  useEffect(() => {
    if (!selected || !lastMessageId) return;
    api.post(`/messages/conversations/${selected}/read/`).catch(() => {});
  }, [selected, lastMessageId]);

  useEffect(() => {
    if (!selected && conversations.data?.length) setSelected(conversations.data[0].id);
  }, [conversations.data, selected]);

  const form = useForm<MessageValues>({ resolver: zodResolver(messageSchema), defaultValues: { body: "" } });

  const send = useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) =>
      api.post(`/messages/conversations/${id}/messages/`, { body }),
    onSuccess: () => {
      form.reset({ body: "" });
      queryClient.invalidateQueries({ queryKey: keys.conversation(selected || "") });
      queryClient.invalidateQueries({ queryKey: keys.conversations });
    },
    onError: (error) => setNotice(errorMessage(error)),
  });

  if (conversations.isPending) return <LoadingState label="Loading conversations…" />;
  if (conversations.isError) return <ErrorState error={conversations.error} retry={() => conversations.refetch()} />;
  const list = conversations.data || [];
  if (!list.length) {
    return (
      <EmptyState
        title="No conversations yet"
        description="Send a contact request to a donor. Once accepted, you can message them here."
        action={{ href: "/dashboard/contact-requests", label: "View contact requests" }}
      />
    );
  }

  return (
    <div className="space-y-3">
      {notice && <Alert variant="error">{notice}</Alert>}
      <p className="text-xs text-gray-500">
        Messages refresh automatically via REST polling. {WS_URL ? `Realtime gateway configured: ${WS_URL}` : "No WebSocket gateway configured."}
      </p>
      <div className="grid gap-4 lg:grid-cols-[18rem_1fr]">
        <nav aria-label="Conversations" className="card max-h-[32rem] overflow-y-auto p-2">
          <ul className="space-y-1">
            {list.map((conversation) => (
              <li key={conversation.id}>
                <button
                  type="button"
                  onClick={() => setSelected(conversation.id)}
                  aria-current={selected === conversation.id ? "true" : undefined}
                  className={`w-full rounded-lg px-3 py-3 text-left transition-colors ${selected === conversation.id ? "bg-blood-50" : "hover:bg-gray-50"}`}
                >
                  <p className="truncate text-sm font-semibold text-charcoal-900">{conversation.other_user_name}</p>
                  <p className="mt-1 truncate text-xs text-gray-500">{conversation.last_message?.body || "No messages yet"}</p>
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <section className="card flex max-h-[36rem] min-h-[28rem] flex-col" aria-label="Message thread">
          {!selected ? (
            <div className="flex flex-1 items-center justify-center text-sm text-gray-500">Select a conversation to read messages.</div>
          ) : (
            <>
              <header className="flex items-center gap-2 border-b border-gray-100 px-5 py-4">
                <MessageCircle className="h-5 w-5 text-blood-700" aria-hidden="true" />
                <h2 className="font-semibold text-charcoal-900">{list.find((c) => c.id === selected)?.other_user_name || "Conversation"}</h2>
              </header>
              <div className="flex-1 space-y-3 overflow-y-auto bg-gray-50/50 p-5" aria-live="polite">
                {thread.isPending && <LoadingState label="Loading messages…" />}
                {thread.isError && <ErrorState error={thread.error} retry={() => thread.refetch()} />}
                {thread.isSuccess && (thread.data?.length ?? 0) === 0 && <p className="text-center text-sm text-gray-500">No messages yet. Say hello.</p>}
                {thread.data?.map((message) => {
                  const mine = message.sender === user?.id;
                  return (
                    <div key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${mine ? "bg-blood-800 text-white" : "bg-white text-charcoal-800 ring-1 ring-gray-200"}`}>
                        <p className="whitespace-pre-wrap break-words">{message.body}</p>
                        <p className={`mt-1 text-[10px] ${mine ? "text-blood-200" : "text-gray-400"}`}>{formatDateTime(message.created_at)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
              <form
                className="flex items-end gap-3 border-t border-gray-100 p-4"
                onSubmit={form.handleSubmit((values) => send.mutate({ id: selected, body: values.body }))}
                noValidate
              >
                <FieldTextarea label="Message" className="flex-1" rows={2} {...form.register("body")} error={form.formState.errors.body?.message} placeholder="Write a message…" />
                <button type="submit" className="btn-primary" disabled={send.isPending}>
                  <Send className="h-4 w-4" aria-hidden="true" /> {send.isPending ? "Sending…" : "Send"}
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
