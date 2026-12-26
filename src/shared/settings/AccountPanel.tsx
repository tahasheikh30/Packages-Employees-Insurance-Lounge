import type { Me } from "../auth/AuthGate";
import { initials } from "../chrome";
import { Group, Row } from "./parts";

export function AccountPanel({ me }: { me: Me }) {
  return (
    <>
      <div className="setting-who">
        <span className="av" aria-hidden="true">{initials(me.username)}</span>
        <div><p className="setting-title">{me.username}</p><p className="setting-desc">{me.email}</p></div>
      </div>
      <Group title="Account details">
        <Row title="Sign-in name"><span>{me.username}</span></Row>
        <Row title="Email"><span>{me.email}</span></Row>
        <Row title="Account type"><span>{me.kind === "staff" ? "Staff" : "Employee"}</span></Row>
      </Group>
    </>
  );
}
