"use client";

import Pusher from "pusher-js";
import { FormEvent, useEffect, useRef, useState } from "react";
import { markConversationReadAction, sendMessageAction } from "@/app/actions/chat";

export type ChatMessage = { id: string; conversationId: string; senderId: string; body: string; createdAt: string; sender: { name: string; avatarUrl: string | null } };

export function ChatWindow({ conversationId, currentUserId, initialMessages }: { conversationId: string; currentUserId: string; initialMessages: ChatMessage[] }) {
  const [messages, setMessages] = useState(initialMessages);
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
    const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
    if (!key || !cluster) return;
    const pusher = new Pusher(key, { cluster, channelAuthorization: { endpoint: "/api/pusher/auth", transport: "ajax" } });
    const channel = pusher.subscribe(`private-conversation-${conversationId}`);
    const receive = (message: ChatMessage) => {
      setMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message]);
      if (message.senderId !== currentUserId) void markConversationReadAction(conversationId);
    };
    channel.bind("new-message", receive);
    return () => { channel.unbind("new-message", receive); pusher.unsubscribe(`private-conversation-${conversationId}`); pusher.disconnect(); };
  }, [conversationId, currentUserId]);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);
  useEffect(() => { void markConversationReadAction(conversationId); }, [conversationId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = body.trim();
    if (!text || pending) return;
    setPending(true); setError(""); setBody("");
    const optimisticId = `optimistic-${crypto.randomUUID()}`;
    const optimistic: ChatMessage = { id: optimisticId, conversationId, senderId: currentUserId, body: text, createdAt: new Date().toISOString(), sender: { name: "You", avatarUrl: null } };
    setMessages((current) => [...current, optimistic]);
    try {
      const result = await sendMessageAction(conversationId, text);
      if (result.error || !result.message) {
        setMessages((current) => current.filter((message) => message.id !== optimisticId));
        setError(result.error ?? "Message could not be sent."); setBody(text);
      } else {
        setMessages((current) => current.some((message) => message.id === result.message.id)
          ? current.filter((message) => message.id !== optimisticId)
          : current.map((message) => message.id === optimisticId ? result.message! : message));
      }
    } catch {
      setMessages((current) => current.filter((message) => message.id !== optimisticId));
      setError("Message could not be sent. Please try again."); setBody(text);
    } finally {
      setPending(false);
    }
  }

  return <section className="chat-window" aria-label="Conversation messages">
    <div className="chat-messages" aria-live="polite">{messages.map((message) => <article className={`chat-message ${message.senderId === currentUserId ? "mine" : "theirs"}`} key={message.id}>
      <div className="chat-bubble"><p>{message.body}</p><time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time></div>
    </article>)}<div ref={bottom} /></div>
    {error && <p className="form-error chat-error" role="alert">{error}</p>}
    <form className="chat-compose" onSubmit={submit}><label className="visually-hidden" htmlFor="chat-message">Message</label><textarea id="chat-message" value={body} onChange={(event) => setBody(event.target.value)} maxLength={2000} rows={1} placeholder="Write a kind note…" required /><button className="store-button" disabled={pending || !body.trim()}>{pending ? "Sending…" : "Send"}</button></form>
  </section>;
}
