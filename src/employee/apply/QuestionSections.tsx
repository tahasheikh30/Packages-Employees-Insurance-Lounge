import type { ReactNode } from "react";
import { DocumentUploads } from "./DocumentUploads";
import { PricingFields, QuestionFields, type Sheet } from "./QuestionField";
import type { FormKind, groupQuestions } from "./questions";
import type { useDocuments } from "./useDocuments";

type Documents = ReturnType<typeof useDocuments>;
export type SectionProps = {
  sheet: Sheet; groups: ReturnType<typeof groupQuestions>; documents: Documents;
  familyPicker: ReactNode; insuredName: string; // insuredName: the family member the plan is bought for, or ""
};

export function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="wcard stack" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{title}</h2>
      {children}
    </section>
  );
}

const Uploads = ({ documents: { slots, files, problems, pick } }: { documents: Documents }) =>
  <DocumentUploads slots={slots} files={files} problems={problems} onPick={pick} />;

/** The plan's main questions: what decides the price, then the rest, then who else is covered. */
export function MainQuestions({ sheet, groups, familyPicker }: Pick<SectionProps, "sheet" | "groups" | "familyPicker">) {
  return (
    <>
      <PricingFields sheet={sheet} />
      <QuestionFields questions={groups.main} sheet={sheet} />
      {familyPicker}
    </>
  );
}

function MotorSections({ documents, insuredName, ...main }: SectionProps) {
  return (
    <Section id="vehicle" title="Vehicle details">
      <MainQuestions {...main} />
      {insuredName && <p className="hint">These papers must be in {insuredName}'s name, the person being insured, not yours.</p>}
      <Uploads documents={documents} />
    </Section>
  );
}

function TravelSections({ documents, sheet, groups, familyPicker }: SectionProps) {
  return (
    <>
      <Section id="trip" title="Trip details"><MainQuestions sheet={sheet} groups={groups} familyPicker={familyPicker} /></Section>
      <Section id="beneficiary" title="Beneficiary details"><QuestionFields questions={groups.beneficiary} sheet={sheet} /></Section>
      <Section id="declaration" title="Declaration"><QuestionFields questions={groups.declarations} sheet={sheet} /></Section>
      <Section id="documents" title="Documents"><Uploads documents={documents} /></Section>
    </>
  );
}

/** The cards a plan with its own insurer form adds after "Your details". Other plans ask their questions inside that card. */
export const FORM_SECTIONS: Partial<Record<FormKind, (props: SectionProps) => ReactNode>> = { motor: MotorSections, travel: TravelSections };

/** The papers of a plan without a form of its own, after its questions. */
export function PlanDocuments({ documents }: { documents: Documents }) {
  return documents.slots.length > 0 && <Section id="plan-docs" title="Documents"><Uploads documents={documents} /></Section>;
}
