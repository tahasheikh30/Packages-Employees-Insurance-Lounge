import { useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../../shared/api";
import { useSession } from "../../shared/auth/AuthGate";
import { useAction } from "../../shared/useAction";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Notice } from "../../shared/ui";
import type { Options, PlanRecord, ProductRecord } from "../catalogue/model";
import { PlanForm } from "../catalogue/PlanForm";
import { RateTable } from "../catalogue/RateTable";
import { PageHead } from "../ui/PageHead";
import { Status } from "../ui/Status";

export function PlanEditor() {
  const { productId, planId } = useParams();
  const { can } = useSession();
  const adding = planId === "new";
  const products = useLoad<ProductRecord[]>("/api/underwriting/products");
  const plans = useLoad<PlanRecord[]>(`/api/underwriting/plans?product_id=${productId}`);
  const options = useLoad<Options>("/api/underwriting/options");
  const [latest, setLatest] = useState<PlanRecord | null>(null);
  const [notice, setNotice] = useState("");
  const { problem, setProblem, attempt } = useAction();

  const product = products.data?.find((p) => p.id === productId);
  const strategy = options.data?.strategies.find((s) => s.name === product?.pricing_strategy);
  const loaded = plans.data?.find((p) => p.id === planId);
  const plan = latest && latest.id === planId ? latest : loaded ?? null;
  const back = { to: `/catalogue/${productId}`, label: product?.name ?? "Product" };

  if (!product || !strategy || (!adding && !plan)) {
    const waiting = !(products.error || plans.error || options.error) && (!products.data || !plans.data || !options.data);
    return <><PageHead title="Plan" back={back} /><ErrorBox>{products.error || plans.error || options.error}</ErrorBox>{!waiting && !products.error && !plans.error && !options.error && <p>This plan is not available.</p>}</>;
  }
  const manage = can("plan.manage", product.provider_id);
  const saved = (p: PlanRecord, message: string) => { setLatest(p); setNotice(message); setProblem(""); };

  async function toggleSale() {
    if (!plan) return;
    setNotice("");
    await attempt(async () => {
      const r = plan.is_active
        ? await api<PlanRecord>(`/api/underwriting/plans/${plan.id}`, { method: "DELETE" })
        : await api<PlanRecord>(`/api/underwriting/plans/${plan.id}`, { method: "PATCH", body: { version: plan.version, is_active: true, effective_to: null } });
      saved(r, plan.is_active ? "The plan is retired. Existing policies are not affected." : "The plan is back on sale.");
    });
  }

  return (
    <>
      <PageHead title={adding ? `New plan for ${product.name}` : plan!.name} back={back}
        intro={!adding && <Status value={plan!.is_active ? "on_sale" : "off"} label={plan!.is_active ? "On sale" : "Retired"} />}>
        {!adding && manage && <button type="button" className="btn ghost" onClick={() => void toggleSale()}>{plan!.is_active ? "Retire this plan" : "Put back on sale"}</button>}
      </PageHead>
      <ErrorBox>{problem}</ErrorBox>
      <Notice>{notice}</Notice>
      <PlanForm key={plan ? `${plan.id}-${plan.version}` : "new"} product={product} strategy={strategy} plan={adding ? null : plan} manage={manage} onSaved={saved} />
      {!adding && plan && <RateTable key={`r-${plan.id}-${plan.version}`} plan={plan} strategy={strategy} manage={manage} onSaved={saved} />}
    </>
  );
}
