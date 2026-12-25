import { SettingsView } from "@/src/components/settings/settingsView";
import { listSessions } from "@/src/lib/actions/sessions";
import { requireUser } from "@/src/lib/auth-server";

export default async function SettingsPage() {
  const [user, sessions] = await Promise.all([requireUser(), listSessions()]);

  return <SettingsView user={user} sessions={sessions} />;
}
