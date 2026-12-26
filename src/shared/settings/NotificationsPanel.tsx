import { Group, Row, SwitchRow } from "./parts";
import type { PreferenceControls } from "./usePreferences";

export function NotificationsPanel({ prefs, change }: PreferenceControls) {
  return (
    <>
      <Group title="Emails you can switch off">
        <SwitchRow title="Request updates" description="When a plan or securities account request is decided or moves on."
          checked={prefs.email_request_updates} onChange={(email_request_updates) => change({ email_request_updates })} />
        <SwitchRow title="Claim updates" description="When a claim is received and as it progresses."
          checked={prefs.email_claim_updates} onChange={(email_claim_updates) => change({ email_claim_updates })} />
        <SwitchRow title="Renewal reminders" description="Before a policy reaches its end date."
          checked={prefs.email_renewal_reminders} onChange={(email_renewal_reminders) => change({ email_renewal_reminders })} />
      </Group>
      <Group title="Always sent" hint="These protect your account or need you to act, so they cannot be switched off.">
        <Row title="Sign-in codes and passwords" />
        <Row title="A request or claim that needs something from you" />
        <Row title="A policy issued, expired or cancelled" />
      </Group>
    </>
  );
}
