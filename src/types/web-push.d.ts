// web-push 4 ships without types; only what the app uses.
declare module "web-push" {
  export type PushSubscription = { endpoint: string; keys: { p256dh: string; auth: string } };
  export function sendNotification(
    subscription: PushSubscription,
    payload: string,
    options: { vapidDetails: { subject: string; publicKey: string; privateKey: string }; TTL?: number; timeout?: number },
  ): Promise<{ statusCode: number }>;
}
