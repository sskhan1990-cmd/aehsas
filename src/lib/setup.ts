import { useWs } from "@/screens/common";
import { getSession } from "@/lib/store";
import { isReady } from "@/lib/rules";

export type Step = { short?: string; label: string; done: boolean; to: string; why: string; cta: string; doneText: string };

/** The five setup steps, worked out from what the company already has. Used by the dashboard and the guide bar. */
export function useSetup() {
  const w = useWs();
  const notReady = w.records.find((r) => !r.archived && !isReady(r));
  const ready = w.records.find((r) => !r.archived && isReady(r));
  const steps: Step[] = [
    { short: "Factory", label: "Add a factory", doneText: "Factory added", done: w.factories.length > 0, to: "/factories?new=1", why: "Every passport shows the country it was made in. You choose if the factory name is public.", cta: "Add a factory" },
    { short: "Material", label: "Add a material", doneText: "Material added", done: w.materials.length > 0, to: "/materials?new=1", why: "List what your products are made of and where it comes from.", cta: "Add a material" },
    { short: "Product", label: "Add a product", doneText: "Product added", done: w.records.length > 0, to: "/products?new=1", why: "Create the product, or the batch, that the passport is for.", cta: "Add a product" },
    { short: "Product ready", label: "Make a product ready", doneText: "Product is ready", done: w.records.some((r) => isReady(r)), to: notReady ? `/products/${notReady.id}` : "/products", why: "Fill in the readiness checklist so nothing blocks publishing.", cta: "Open your product" },
    { short: "Publish", label: "Publish a passport", doneText: "Passport published", done: w.passports.length > 0, to: ready ? `/products/${ready.id}` : "/products", why: "Publish to get a public page and a QR code for the product.", cta: "Open your product" },
  ];
  const dismissed = !!getSession().dismissedChecklist?.[w.me.wsId ?? ""];
  const complete = steps.every((s) => s.done) || dismissed;
  const firstTime = [w.factories, w.materials, w.artisans, w.evidence, w.claims, w.records, w.suppliers, w.requests, w.passports].every((l) => l.length === 0);
  return { steps, complete, firstTime, w };
}
