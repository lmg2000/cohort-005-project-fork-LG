# Cadence

An online course platform where Instructors publish Courses and Students buy and work through them.

## Language

### People

**Student**:
A person who buys and takes Courses.
_Avoid_: Learner, customer

### Buying

**Purchase**:
A Student's payment for one Course, recording the amount they paid.
_Avoid_: Order, transaction

**Seat**:
One place on a Course bought for a team as part of a Purchase. A Seat is claimed once a Student redeems its Coupon.
_Avoid_: Licence, coupon (for the place itself)

**Coupon**:
The code a Student redeems to claim a Seat.
_Avoid_: Voucher, invite code

### Getting money back

**Refund Request**:
A Student's ask, with a reason, to get their money back for a Purchase. It is Requested, then Approved or Declined. A Purchase can have at most one.
_Avoid_: Cancellation, Reversal, Refund (for the ask itself)

**Refund**:
The money returned to a Student when their Refund Request is Approved. It is always the amount the Student paid for the Purchase. A Declined Refund Request produces no Refund.
_Avoid_: Reversal, cancellation

**Refund Window**:
The period in which a Student can raise a Refund Request: from the day of the Purchase through the 14th day after it, counted in UTC calendar days.
_Avoid_: Cancellation window, cooling-off period
