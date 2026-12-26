import { Choice } from "../Choice";
import { Group, Row, SwitchRow } from "./parts";
import type { PreferenceControls } from "./usePreferences";

export function DisplayPanel({ prefs, change }: PreferenceControls) {
  return (
    <>
      <Group title="Theme" hint="System follows your device.">
        <Choice name="theme" legend="Theme" value={prefs.theme} onChange={(theme) => change({ theme })}
          options={[["system", "System"], ["light", "Light"], ["dark", "Dark"]]} />
      </Group>
      <Group title="Layout and reading">
        <Row title="Density" description="Compact fits more on the screen.">
          <Choice name="density" legend="Density" value={prefs.density} onChange={(density) => change({ density })}
            options={[["comfortable", "Comfortable"], ["compact", "Compact"]]} />
        </Row>
        <Row title="Text size" description="Larger text is easier to read.">
          <Choice name="text" legend="Text size" value={prefs.text_size} onChange={(text_size) => change({ text_size })}
            options={[["normal", "Normal"], ["large", "Large"]]} />
        </Row>
        <SwitchRow title="Animations" description="Movement and fades." checked={prefs.animations} onChange={(animations) => change({ animations })} />
      </Group>
    </>
  );
}
