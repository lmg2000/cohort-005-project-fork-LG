import { describe, it, expect } from "vitest";
import {
  decideRefundEligibility,
  lastDayOfRefundWindow,
  type RefundFacts,
} from "./refunds";

const purchasedAt = "2026-11-01T23:30:00.000Z";

function facts(overrides: Partial<RefundFacts> = {}): RefundFacts {
  return {
    purchasedAt,
    amountPaid: 7900,
    hasRefundRequest: false,
    isTeamPurchase: false,
    hasClaimedSeat: false,
    lessonCount: 10,
    completedLessonCount: 3,
    secondsWatched: 60 * 60,
    ...overrides,
  };
}

const during = new Date("2026-11-10T12:00:00.000Z");

describe("decideRefundEligibility", () => {
  it("offers the amount paid on an eligible individual Purchase", () => {
    expect(decideRefundEligibility(facts(), during)).toEqual({
      eligible: true,
      amount: 7900,
      lastDayOfWindow: "2026-11-15",
    });
  });

  it("refunds the amount paid, not the list price, after a price change", () => {
    const result = decideRefundEligibility(facts({ amountPaid: 4999 }), during);
    expect(result).toMatchObject({ eligible: true, amount: 4999 });
  });

  describe("one Refund Request per Purchase", () => {
    it("blocks a second Refund Request, even after a Decline", () => {
      expect(
        decideRefundEligibility(facts({ hasRefundRequest: true }), during)
      ).toEqual({ eligible: false, reason: "already-requested" });
    });
  });

  describe("Refund Window", () => {
    it("ends 14 UTC days after the Purchase day", () => {
      expect(lastDayOfRefundWindow(purchasedAt)).toBe("2026-11-15");
    });

    it("is open through the whole of the last day", () => {
      const lastMoment = new Date("2026-11-15T23:59:59.000Z");
      expect(decideRefundEligibility(facts(), lastMoment).eligible).toBe(true);
    });

    it("is closed the day after", () => {
      const dayAfter = new Date("2026-11-16T00:00:00.000Z");
      expect(decideRefundEligibility(facts(), dayAfter)).toEqual({
        eligible: false,
        reason: "window-closed",
      });
    });
  });

  describe("individual Purchase", () => {
    it("blocks at 2 hours watched", () => {
      expect(
        decideRefundEligibility(facts({ secondsWatched: 2 * 60 * 60 }), during)
      ).toEqual({ eligible: false, reason: "watched-too-much" });
    });

    it("blocks at half the lessons completed", () => {
      expect(
        decideRefundEligibility(facts({ completedLessonCount: 5 }), during)
      ).toEqual({ eligible: false, reason: "completed-too-much" });
    });

    it("allows just under half the lessons completed", () => {
      expect(
        decideRefundEligibility(facts({ completedLessonCount: 4 }), during)
          .eligible
      ).toBe(true);
    });
  });

  describe("team Purchase", () => {
    it("blocks once any Seat is claimed", () => {
      expect(
        decideRefundEligibility(
          facts({ isTeamPurchase: true, hasClaimedSeat: true }),
          during
        )
      ).toEqual({ eligible: false, reason: "seat-claimed" });
    });

    it("ignores the buyer's own watching and progress", () => {
      const result = decideRefundEligibility(
        facts({
          isTeamPurchase: true,
          secondsWatched: 10 * 60 * 60,
          completedLessonCount: 10,
        }),
        during
      );
      expect(result.eligible).toBe(true);
    });
  });
});
