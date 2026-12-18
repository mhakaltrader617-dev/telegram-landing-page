
declare const process: {
  env: {
    TELEGRAM_BOT_TOKEN?: string;
  };
};

export default async function handler(req: any, res: any) {
  // Only allow Telegram POST requests
  if (req.method !== "POST") {
    return res.status(405).json({
      ok: false,
      error: "Method Not Allowed"
    });
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;

  if (!token) {
    console.error("TELEGRAM_BOT_TOKEN is missing");

    return res.status(500).json({
      ok: false,
      error: "Bot token is missing"
    });
  }

  try {
    let update = req.body;

    // Handle string request body if necessary
    if (typeof update === "string") {
      update = JSON.parse(update);
    }

    if (!update || typeof update !== "object") {
      return res.status(400).json({
        ok: false,
        error: "Invalid request body"
      });
    }

    const request = update.chat_join_request;

    // Ignore other Telegram updates
    if (!request) {
      return res.status(200).json({
        ok: true,
        message: "No join request"
      });
    }

    if (!request.chat?.id || !request.from?.id) {
      return res.status(400).json({
        ok: false,
        error: "Invalid join request"
      });
    }

    const telegramResponse = await fetch(
      "https://api.telegram.org/bot" +
        token +
        "/approveChatJoinRequest",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          chat_id: request.chat.id,
          user_id: request.from.id
        })
      }
    );

    const result = await telegramResponse.json();

    if (!telegramResponse.ok || !result.ok) {
      console.error("Telegram approval failed:", result);

      return res.status(502).json({
        ok: false,
        error: result.description || "Approval failed"
      });
    }

    console.log(
      "Join request approved for user:",
      request.from.id
    );

    return res.status(200).json({
      ok: true,
      message: "Join request approved"
    });

  } catch (error) {
    console.error("Webhook error:", error);

    return res.status(500).json({
      ok: false,
      error: "Webhook processing failed"
    });
  }
}
