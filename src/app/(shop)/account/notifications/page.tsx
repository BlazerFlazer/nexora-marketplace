import { NotificationsClient } from "@/components/account/notifications-client";

export default function NotificationsPage() {
  return (
    <div>
      <h1 className="mb-6 font-display text-4xl font-bold tracking-[-0.04em]">Notifications</h1>
      <NotificationsClient />
    </div>
  );
}
