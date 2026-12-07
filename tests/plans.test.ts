import { describe, expect, it } from "vitest";
import {
  FEATURE_KEYS,
  PRESETS,
  currentPlanLabel,
  featuresAfterUpgrade,
  isUpgrade,
  planLadder,
  type FeatureKey,
} from "../convex/lib/features";

const preset = (id: string) => [...PRESETS.find((p) => p.id === id)!.features] as FeatureKey[];

describe("plan upgrades", () => {
  it("only higher plans count as upgrades", () => {
    expect(isUpgrade(preset("menu"), "billing")).toBe(true);
    expect(isUpgrade(preset("menu"), "all")).toBe(true);
    expect(isUpgrade(preset("billing"), "menu")).toBe(false);
    expect(isUpgrade(preset("billing"), "billing")).toBe(false);
    expect(isUpgrade([...FEATURE_KEYS], "all")).toBe(false);
    expect(isUpgrade(preset("menu"), "made-up")).toBe(false);
  });

  it("never removes a feature the cafe already has", () => {
    const custom: FeatureKey[] = ["offers", "gst", "billing", "orders"];
    const after = featuresAfterUpgrade(custom, "billing");
    for (const k of custom) expect(after).toContain(k);
    for (const k of preset("billing")) expect(after).toContain(k);
  });

  it("treats food photos as an add-on outside every plan", () => {
    for (const p of PRESETS) expect(p.features).not.toContain("foodPhotos");
    // Same plan plus photos is an upgrade; same plan without is not.
    expect(isUpgrade(preset("menu"), "menu", true)).toBe(true);
    expect(isUpgrade(preset("menu"), "menu", false)).toBe(false);
    expect(featuresAfterUpgrade(preset("menu"), "billing", true)).toContain("foodPhotos");
    expect(featuresAfterUpgrade(preset("menu"), "billing", false)).not.toContain("foodPhotos");
    // Choosing "without photos" never removes photos a cafe already has.
    expect(featuresAfterUpgrade([...preset("menu"), "foodPhotos"], "billing", false)).toContain("foodPhotos");
    // A cafe with photos is still on its plan.
    expect(currentPlanLabel([...preset("billing"), "foodPhotos"])).toBe("Elite");
  });

  it("marks each plan current, included or upgrade", () => {
    const ladder = planLadder(preset("billing"));
    expect(ladder.map((p) => [p.label, p.status])).toEqual([
      ["Basic", "included"],
      ["Elite", "current"],
      ["Business", "upgrade"],
    ]);
  });
});

describe("currentPlanLabel", () => {
  it("names the biggest plan the cafe fully has", () => {
    expect(currentPlanLabel(preset("menu"))).toBe("Basic");
    expect(currentPlanLabel(preset("billing"))).toBe("Elite");
    expect(currentPlanLabel([...FEATURE_KEYS])).toBe("Business");
    expect(currentPlanLabel(["orders"])).toBe("Custom");
  });
});
