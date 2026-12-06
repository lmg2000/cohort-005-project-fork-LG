# Which notification provider should Cadence use?

Research for [issue #3](https://github.com/lmg2000/cohort-005-project-fork-LG/issues/3) (map: [#2](https://github.com/lmg2000/cohort-005-project-fork-LG/issues/2)).
Researched 2026-12-06. Pricing facts are as read from the vendors' pricing pages on that date and will drift.

## Recommendation

**Knock.** It meets every must-have on its free plan: 10,000 messages/month, unlimited workflows, preferences included, a React bell + popover feed (`@knocklabs/react`), email, and a typed Node SDK with `workflows.trigger` and a user upsert. Its weak spots are that web push goes through Firebase Cloud Messaging (Knock has no first-party web push channel), there is no prebuilt React preferences component (only a `usePreferences` hook), and it is not self-hostable.

**Runner-up: Novu.** It has the best prebuilt UI (`<Inbox />` with a built-in per-workflow × per-channel Preferences panel) and is open-core / self-hostable. But its free cloud tier caps you at **5 workflows** and 24h activity retention, and web push also needs a third-party push provider. If Cadence ends up with five or fewer Notification types, or wants open source badly, Novu is a reasonable swap.

MagicBell and SuprSend both have first-party web push, but MagicBell's free tier is only 1,000 deliveries/month, and SuprSend's free tier excludes preferences, which is a must-have. Courier does browser push only through providers like OneSignal and has no confirmed prebuilt React preferences component.

## Comparison

| Criterion | Knock | Novu | Courier | MagicBell | SuprSend |
| --- | --- | --- | --- | --- | --- |
| In-app feed + React component | Yes: `@knocklabs/react` `NotificationIconButton` + `NotificationFeedPopover` [1] | Yes: `@novu/react` `<Inbox />` (Bell, Notifications, Preferences) [6] | Yes: `@trycourier/courier-react` v9 `<CourierInbox />` [10] | Yes: `@magicbell/react` `FloatingInbox`, `Inbox` [13] | Yes: in-app feed; free tier carries SuprSend branding [15] |
| Web push (browser) | Via FCM only. "Knock does not have a first-party web push channel" [2] | Via push providers (FCM, OneSignal, Pushpad, Pusher Beams, Push Webhook); per-provider web support not stated on the page [8] | Via providers (OneSignal guide; Pusher Beams web mode) [11] | First-party: your own VAPID keys, browser subscription saved via `PUT /v2/channels/web_push/tokens` [14] | First-party: VAPID key from SuprSend dashboard, `webpush.registerPush()` [16] |
| Email channel | Yes [3] | Yes [5] | Yes [12] | Yes (SES, Mailgun, SMTP, SendGrid…) [13b] | Yes [15] |
| Free tier (as of 2026-12-06) | $0, 10,000 messages/mo, unlimited workflows & channels, preferences included, no hard cap [3] | $0, 10,000 workflow runs/mo, **max 5 workflows**, 2 envs, 24h activity retention [5] | $0, 10,000 sends/mo [12] | $0 "Builder", **1,000 deliveries/mo**, 1 project [13c] | $0, 10,000 notifications/mo, but **preferences, preference center UI, digest, batching not included** [15] |
| Node SDK (trigger + identify) | `@knocklabs/node` v1: `workflows.trigger`, `users.update` (upsert) [4] | `@novu/api`: `novu.trigger`, `subscribers.create` (upsert) [7] | `@trycourier/courier` (v7) [10]; shapes not verified | Browser/Node client exists [13b]; shapes not verified | `@suprsend/node-sdk`: `workflows.trigger(new WorkflowTriggerRequest(...))` [17] |
| Per-type × per-channel preferences | Yes: `workflows.<key>.channel_types` in a PreferenceSet [9]; React: `usePreferences` hook only, no prebuilt component [9b] | Yes: global + per-workflow channel toggles, prebuilt in Inbox [8b] | Topics with optional per-topic channel selection [11b]; React component not confirmed | Yes: `UserPreferences` toggles channels per category [13] | Yes on paid plans; **not on free** [15] |
| Self-hostable / OSS | No | Yes: MIT core, `enterprise/` folder commercial; self-hosted lacks some Inbox features [6b][6c] | No | No | No |
| Local dev / faking in tests | Separate dev environment; fake behind an adapter | Dev + Prod envs; can self-host locally (needs MongoDB + Redis) [6c] | Adapter | Adapter | Adapter |

## Trigger and identify API shapes

### Knock (`@knocklabs/node`, v1)

From the knock-node README [4]:

```ts
import Knock from "@knocklabs/node";
const knock = new Knock({ apiKey: process.env.KNOCK_API_KEY });

await knock.workflows.trigger("refund-request-approved", {
  recipients: [userId],          // Cadence internal user id (string)
  data: { refundRequestId, courseTitle },
});
```

Identify is `PUT /v1/users/{user_id}`, documented as an upsert that merges properties [4b]. In the v1 SDK this is `knock.users.update(userId, { name, email })`. I could not find this call shown verbatim in the fetched docs; the method name follows the SDK's resource pattern (`client.users.get` is shown in the README) and should be checked when implementing.

Client side, `KnockProvider` takes `apiKey` (public key) and `user={{ id }}`, and `KnockFeedProvider` takes `feedId`. Before shipping, turn on enhanced security mode and pass a server-signed `userToken`, since without it feeds are readable by anyone with the feed ID [1].

Web push setup [2]: add an FCM channel in Knock, add `firebase` and a `firebase-messaging-sw.js` service worker, call `Notification.requestPermission()` and `getToken(...)` with the VAPID key, then `knock.user.setChannelData(fcmChannelId, { tokens: [token] })`. To unsubscribe, set `tokens: []`.

### Novu (`@novu/api`)

From the TypeScript SDK docs [7]:

```ts
import { Novu } from "@novu/api";
const novu = new Novu({ secretKey: process.env.NOVU_SECRET_KEY });

await novu.trigger({
  workflowId: "refund-request-approved",
  to: { subscriberId: userId },
  payload: { refundRequestId },
});

await novu.subscribers.create({ subscriberId: userId, email, firstName }); // upsert
```

`create` updates an existing subscriber unless `failIfExists` is set [7].

## Notes for Cadence

- **Free-tier fit.** Cadence's Notification types are not decided yet (map #2). Knock's unlimited workflows means the count doesn't matter in development. Novu's 5-workflow cap could block it.
- **Web push is the common gap.** Only MagicBell and SuprSend handle browser push first-party, and each fails another must-have on its free tier. With Knock, budget for a Firebase project, a service worker, and a permission-prompt UX. That lines up with the map's open "Web push permission UX" question.
- **Preferences UI.** With Knock, Cadence builds the `/settings` toggles itself with `usePreferences`, or links to Knock's hosted preference page (which only supports the `default` preference set [9]). With Novu, it comes prebuilt in the Inbox.
- **Testing.** No candidate ships an official in-memory fake. The simplest plan with any of them is a thin `notifications` adapter in Cadence (`trigger`, `identify`) with a fake implementation for tests and DevUI.
- **SSR.** The Knock React docs say nothing about SSR. The feed components need browser APIs, so expect to render them client-only in React Router. Not verified.

## Not verified

- Knock `users.update` exact v1 signature (see above).
- Courier and MagicBell Node SDK call shapes. Courier's free-tier channel and preferences coverage isn't listed on its pricing page.
- Which Novu push providers support browser targets, apart from FCM web.
- Whether Novu's `<Inbox />` and Preferences are fully usable on the free tier. The pricing page's comparison table couldn't be mapped to tiers.

## Sources

1. Knock, "Integrating the NotificationFeedPopover": https://docs.knock.app/in-app-ui/react/feed
2. Knock, "Sending web push notifications with FCM": https://docs.knock.app/tutorials/sending-web-push-notifications-with-fcm
3. Knock pricing: https://knock.app/pricing
4. knock-node README: https://github.com/knocklabs/knock-node
   4b. Knock API reference, identify user: https://docs.knock.app/api-reference/users/update
5. Novu pricing: https://novu.co/pricing
6. Novu Inbox overview: https://docs.novu.co/platform/inbox/overview
   6b. Novu repository (license, open core): https://github.com/novuhq/novu
   6c. Novu self-hosting overview: https://docs.novu.co/community/self-hosting-novu/overview
7. Novu TypeScript SDK: https://docs.novu.co/platform/sdks/server/typescript, and create subscriber: https://docs.novu.co/api-reference/subscribers/create-a-subscriber
8. Novu push integrations: https://docs.novu.co/platform/integrations/push
   8b. Novu Inbox preferences: https://docs.novu.co/platform/inbox/configuration/preferences
9. Knock preferences overview: https://docs.knock.app/preferences/overview
   9b. Knock `usePreferences`: https://docs.knock.app/in-app-ui/react/sdk/hooks/use-preferences
10. Courier Inbox overview: https://www.courier.com/docs/platform/inbox/inbox-overview
11. Courier WordPress guide (OneSignal browser push): https://www.courier.com/guides/wordpress-notifications/ and Pusher Beams: https://www.courier.com/docs/platform/channels/push/pusher-beams/
    11b. Courier preferences overview: https://www.courier.com/docs/platform/preferences/preferences-overview
12. Courier pricing: https://www.courier.com/pricing
13. MagicBell React: https://www.magicbell.com/docs/libraries/magicbell-react
    13b. MagicBell docs index: https://www.magicbell.com/docs
    13c. MagicBell pricing: https://www.magicbell.com/pricing
14. MagicBell web push: https://www.magicbell.com/docs/channels/web_push
15. SuprSend pricing: https://www.suprsend.com/pricing
16. SuprSend React web push: https://docs.suprsend.com/docs/react-webpush
17. SuprSend Node trigger: https://docs.suprsend.com/docs/node-trigger-workflow-from-api
