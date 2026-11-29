// The rules for whether a Student may raise a Refund Request on a Purchase.
// See GLOSSARY.md for Refund Request, Refund, Refund Window and Seat.

export const REFUND_WINDOW_DAYS = 14;
export const MAX_WATCHED_SECONDS = 2 * 60 * 60;
export const MAX_COMPLETED_SHARE = 0.5;

/** Everything the rules need to know about one Purchase, gathered up front. */
export type RefundFacts = {
  purchasedAt: string;
  amountPaid: number;
  hasRefundRequest: boolean;
  isTeamPurchase: boolean;
  hasClaimedSeat: boolean;
  lessonCount: number;
  completedLessonCount: number;
  secondsWatched: number;
};

export type RefundIneligibleReason =
  | "already-requested"
  | "window-closed"
  | "seat-claimed"
  | "watched-too-much"
  | "completed-too-much";

export type RefundEligibility =
  | { eligible: true; amount: number; lastDayOfWindow: string }
  | { eligible: false; reason: RefundIneligibleReason };

/** The UTC calendar day of an instant, as YYYY-MM-DD. */
export function utcDay(when: Date): string {
  return when.toISOString().slice(0, 10);
}

/** The last UTC calendar day on which a Refund Request can be raised. */
export function lastDayOfRefundWindow(purchasedAt: string): string {
  const deadline = new Date(purchasedAt);
  deadline.setUTCDate(deadline.getUTCDate() + REFUND_WINDOW_DAYS);
  return utcDay(deadline);
}

export function decideRefundEligibility(
  facts: RefundFacts,
  now: Date
): RefundEligibility {
  // One Refund Request per Purchase, whatever became of it.
  if (facts.hasRefundRequest) {
    return { eligible: false, reason: "already-requested" };
  }

  const today = utcDay(now);
  const lastDayOfWindow = lastDayOfRefundWindow(facts.purchasedAt);
  if (today < utcDay(new Date(facts.purchasedAt)) || today > lastDayOfWindow) {
    return { eligible: false, reason: "window-closed" };
  }

  if (facts.isTeamPurchase) {
    // The buyer of Seats may never take the Course themselves, so their own
    // watching and progress say nothing. Only a claimed Seat blocks it.
    if (facts.hasClaimedSeat) {
      return { eligible: false, reason: "seat-claimed" };
    }
  } else {
    if (facts.secondsWatched >= MAX_WATCHED_SECONDS) {
      return { eligible: false, reason: "watched-too-much" };
    }
    if (
      facts.lessonCount > 0 &&
      facts.completedLessonCount / facts.lessonCount >= MAX_COMPLETED_SHARE
    ) {
      return { eligible: false, reason: "completed-too-much" };
    }
  }

  // A Refund is always the amount the Student paid.
  return { eligible: true, amount: facts.amountPaid, lastDayOfWindow };
}

export function describeIneligibility(reason: RefundIneligibleReason): string {
  switch (reason) {
    case "already-requested":
      return "You have already asked for a refund on this purchase.";
    case "window-closed":
      return `The ${REFUND_WINDOW_DAYS}-day refund window has closed.`;
    case "seat-claimed":
      return "A seat on this team purchase has been claimed, so it cannot be refunded.";
    case "watched-too-much":
      return "You have watched too much of this course to get a refund.";
    case "completed-too-much":
      return "You have completed too much of this course to get a refund.";
  }
}
