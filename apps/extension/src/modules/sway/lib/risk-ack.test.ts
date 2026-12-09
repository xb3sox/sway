import { describe, expect, it } from "vitest";

import { DEFAULT_SETTINGS, MODES, needsRiskAck } from "./storage";

describe("age and risk acknowledgement", () => {
  it("starts unconfirmed: no age, no risk accepted", () => {
    expect(DEFAULT_SETTINGS.adult).toBe(false);
    expect(DEFAULT_SETTINGS.riskAccepted).toBe(false);
  });

  it("asks once before Autopilot or auto-swipe", () => {
    expect(needsRiskAck(false, MODES.autopilot)).toBe(true);
    expect(needsRiskAck(false, { ...MODES.copilot, swipe: "auto" })).toBe(true);
    expect(needsRiskAck(true, MODES.autopilot)).toBe(false);
  });

  it("never asks for Copilot or ask/off levels", () => {
    expect(needsRiskAck(false, MODES.copilot)).toBe(false);
  });
});
