import { useSession } from "./auth/AuthGate";
import { Footer } from "./chrome";
import { Settings } from "./Settings";

export function SettingsPage() {
  const { me } = useSession();
  return (
    <>
      <Settings me={me} />
      <Footer />
    </>
  );
}
