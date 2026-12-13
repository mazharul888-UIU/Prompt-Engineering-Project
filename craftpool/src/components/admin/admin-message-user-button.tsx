import { startAdminDirectConversationAction } from "@/app/actions/chat";

export function AdminMessageUserButton({ userId, label = "Message" }: { userId: string; label?: string }) {
  return <form action={startAdminDirectConversationAction} className="admin-message-user"><input type="hidden" name="userId" value={userId} /><button type="submit">{label}</button></form>;
}
