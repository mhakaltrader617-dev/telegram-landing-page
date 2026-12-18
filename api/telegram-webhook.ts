
declare const process: {
  env: {
    TELEGRAM_BOT_TOKEN?: string;
  };
};

export default async function handler(req: any, res: any) {
  // Only allow POST requests
  if (req.method !== "POST") {
    return res.status(405).json({
      ok: false,
      error: "Method Not Allowed"
    });
  }

  // Get Telegram bot token from Vercel environment variables
  const token = process.env.TELEGRAM_BOT_TOKEN;

  if (!token) {
    return res.status(500).json({
      ok: false,
      error: "TELEGRAM_BOT_TOKEN is missing"
    });
  }

  const update = req.body;

  if (!update || typeof update !== "object") {
    return res.status(400).json({
      ok: false,
      error: "Invalid request body"
    });
  }

  const request = update.chat_join_request;

  // Ignore updates that are not join requests
  if (!request) {
    return res.status(200).json({
      ok: true,
      message: "No join request"
    });
  }

  if (!request.chat || !request.from) {
    return res.status(400).json({
      ok: false,
      error: "Invalid join request"
    });
  }

  try {
    const response = await fetch(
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

    const result = await response.json();

    if (!response.ok || !result.ok) {
      console.error("Telegram error:", result);

      return res.status(502).json({
        ok: false,
        error: result.description || "Approval failed"
      });
    }

    return res.status(200).json({
      ok: true,
      message: "Join request approved"
    });

  } catch (error) {
    console.error("Webhook error:", error);

    return res.status(500).json({
      ok: false,
      error: "Telegram connection failed"
    });
  }
}
