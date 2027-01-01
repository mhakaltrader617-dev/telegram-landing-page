import { createHash } from "node:crypto";

const MEMBER_STATUSES = new Set(["member", "administrator", "creator"]);

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export default async function handler(req: any, res: any) {
  if (req.method === "GET") {
    // Re-register the webhook with chat_member updates enabled.
    // Visiting this endpoint after deployment repairs a missing allowed_updates setting.
    const botToken = process.env.BOT_TOKEN;
    const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
    const host = process.env.VERCEL_URL || "telegram-landing-page-five.vercel.app";

    if (!botToken || !webhookSecret) {
      return res.status(500).json({
        ok: false,
        error: "BOT_TOKEN or TELEGRAM_WEBHOOK_SECRET is missing",
      });
    }

    try {
      const telegramResponse = await fetch(
        `https://api.telegram.org/bot${botToken}/setWebhook`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url: `https://${host}/api/telegram-webhook`,
            secret_token: webhookSecret,
            allowed_updates: ["chat_member"],
            drop_pending_updates: false,
          }),
        }
      );
      const telegramResult = await telegramResponse.json().catch(() => ({}));
      if (!telegramResponse.ok || !telegramResult.ok) {
        console.error("Telegram setWebhook failed:", telegramResult);
        return res.status(502).json({ ok: false, error: "Telegram webhook setup failed" });
      }
      return res.status(200).json({
        ok: true,
        message: "Telegram webhook configured with chat_member updates",
        result: telegramResult.result,
      });
    } catch (error) {
      console.error("Telegram setWebhook request failed:", error);
      return res.status(502).json({ ok: false, error: "Could not configure Telegram webhook" });
    }
  }

  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const suppliedSecret = req.headers["x-telegram-bot-api-secret-token"];

  if (!expectedSecret || suppliedSecret !== expectedSecret) {
    console.warn("Rejected Telegram webhook: invalid or missing secret");
    return res.status(401).json({ ok: false });
  }

  try {
    const update = req.body ?? {};
    const event = update.chat_member;

    // A Subscribe is sent only after Telegram reports that the user became a member.
    if (!event) {
      return res.status(200).json({ ok: true, ignored: true });
    }

    const oldStatus = event.old_chat_member?.status;
    const newStatus = event.new_chat_member?.status;
    const user = event.new_chat_member?.user;
    const becameMember =
      !MEMBER_STATUSES.has(oldStatus) &&
      MEMBER_STATUSES.has(newStatus) &&
      user &&
      !user.is_bot;

    if (!becameMember) {
      return res.status(200).json({ ok: true, ignored: true });
    }

    // Keep the server event destination identical to the Pixel installed in index.html.
    const pixelId = "4970917816455514";
    const accessToken = process.env.META_ACCESS_TOKEN;

    if (!accessToken) {
      console.error("Meta CAPI is not configured: META_ACCESS_TOKEN is missing");
      return res.status(500).json({ ok: false, error: "Meta CAPI access token missing" });
    }

    const eventId = `telegram_subscribe_${event.chat?.id ?? "chat"}_${user.id}`;
    const payload = {
      data: [
        {
          event_name: "Subscribe",
          event_time: Math.floor(Date.now() / 1000),
          event_id: eventId,
          action_source: "chat",
          user_data: {
            // Telegram user ID is sent as a normalized, SHA-256 hashed external ID.
            external_id: [sha256(String(user.id))],
          },
          custom_data: {
            channel_id: String(event.chat?.id ?? ""),
            channel_title: event.chat?.title ?? "",
            source: "telegram",
          },
        },
      ],
    };

    const metaResponse = await fetch(
      `https://graph.facebook.com/v22.0/${encodeURIComponent(pixelId)}/events?access_token=${encodeURIComponent(accessToken)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );

    const metaResult = await metaResponse.json().catch(() => ({}));

    if (!metaResponse.ok || metaResult.error) {
      console.error("Meta Subscribe event failed:", metaResult);
      return res.status(502).json({ ok: false, error: "Meta CAPI request failed" });
    }

    console.log("Telegram member joined; Meta Subscribe accepted", {
      event_id: eventId,
      user_id: user.id,
      events_received: metaResult.events_received,
    });

    return res.status(200).json({ ok: true, subscribed: true, events_received: metaResult.events_received });
  } catch (error) {
    console.error("TELEGRAM WEBHOOK ERROR:", error);
    return res.status(500).json({ ok: false });
  }
}
