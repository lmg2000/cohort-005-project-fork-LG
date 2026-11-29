import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "~/db";
import {
  coupons,
  lessonProgress,
  lessons,
  LessonProgressStatus,
  modules,
  purchases,
  refunds,
  videoWatchEvents,
} from "~/db/schema";
import {
  decideRefundEligibility,
  type RefundEligibility,
  type RefundFacts,
} from "./refunds";

type Purchase = typeof purchases.$inferSelect;

function getLatestPurchase(userId: number, courseId: number) {
  return db
    .select()
    .from(purchases)
    .where(and(eq(purchases.userId, userId), eq(purchases.courseId, courseId)))
    .orderBy(sql`${purchases.createdAt} desc`)
    .get();
}

function getLessonIdsForCourse(courseId: number): number[] {
  return db
    .select({ id: lessons.id })
    .from(lessons)
    .innerJoin(modules, eq(lessons.moduleId, modules.id))
    .where(eq(modules.courseId, courseId))
    .all()
    .map((row) => row.id);
}

function hasRefundRequest(purchaseId: number) {
  return Boolean(
    db
      .select({ id: refunds.id })
      .from(refunds)
      .where(eq(refunds.purchaseId, purchaseId))
      .get()
  );
}

function getSeats(purchaseId: number) {
  return db
    .select({ redeemedAt: coupons.redeemedAt })
    .from(coupons)
    .where(eq(coupons.purchaseId, purchaseId))
    .all();
}

function getCompletedLessonCount(userId: number, lessonIds: number[]) {
  if (lessonIds.length === 0) return 0;

  const row = db
    .select({ count: sql<number>`count(*)` })
    .from(lessonProgress)
    .where(
      and(
        eq(lessonProgress.userId, userId),
        eq(lessonProgress.status, LessonProgressStatus.Completed),
        inArray(lessonProgress.lessonId, lessonIds)
      )
    )
    .get();

  return row?.count ?? 0;
}

// Watched time is the furthest point reached in each lesson, added up.
function getSecondsWatched(userId: number, lessonIds: number[]) {
  if (lessonIds.length === 0) return 0;

  return db
    .select({
      furthest: sql<number>`max(${videoWatchEvents.positionSeconds})`,
    })
    .from(videoWatchEvents)
    .where(
      and(
        eq(videoWatchEvents.userId, userId),
        inArray(videoWatchEvents.lessonId, lessonIds)
      )
    )
    .groupBy(videoWatchEvents.lessonId)
    .all()
    .reduce((total, row) => total + row.furthest, 0);
}

function gatherRefundFacts(userId: number, purchase: Purchase): RefundFacts {
  const lessonIds = getLessonIdsForCourse(purchase.courseId);
  const seats = getSeats(purchase.id);

  return {
    purchasedAt: purchase.createdAt,
    amountPaid: purchase.amountPaid,
    hasRefundRequest: hasRefundRequest(purchase.id),
    isTeamPurchase: seats.length > 0,
    hasClaimedSeat: seats.some((seat) => seat.redeemedAt !== null),
    lessonCount: lessonIds.length,
    completedLessonCount: getCompletedLessonCount(userId, lessonIds),
    secondsWatched: getSecondsWatched(userId, lessonIds),
  };
}

/**
 * Whether the Student may raise a Refund Request on their latest Purchase of
 * the Course, or null if they have not bought it.
 */
export function getRefundEligibility(
  userId: number,
  courseId: number,
  now: Date = new Date()
): { purchase: Purchase; eligibility: RefundEligibility } | null {
  const purchase = getLatestPurchase(userId, courseId);
  if (!purchase) return null;

  return {
    purchase,
    eligibility: decideRefundEligibility(
      gatherRefundFacts(userId, purchase),
      now
    ),
  };
}
