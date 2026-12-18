
export default async function handler(req: any, res: any) {
  // Only accept POST requests from Telegram
  if (req.method !== "POST") {
    return res.status(405).json({
      ok: false,
      error: "Method Not Allowed"
    });
  }

  // Read bot token from Vercel environment variables
  const token = process.env.TELEGRAM_BOT_TOKEN;

  if (!token) {
    console.error("ERROR: TELEGRAM_BOT_TOKEN is missing");

    return res.status(500).json({
      ok: false,
      error: "Bot token is missing"
    });
  }

  try {
    // Read Telegram update
    let update = req.body;

    if (typeof update === "string") {
      update = JSON.parse(update);
    }

    if (!update || typeof update !== "object") {
      console.error("ERROR: Invalid Telegram update");

      return res.status(400).json({
        ok: false,
        error: "Invalid request body"
      });
    }

    // Get join request
    const request = update.chat_join_request;

    // Ignore updates that are not join requests
    if (!request) {
      return res.status(200).json({
        ok: true,
        message: "No join request"
      });
    }

    // Validate chat and user IDs
    if (
      request.chat?.id === undefined ||
      request.from?.id === undefined
    ) {
      console.error("ERROR: Chat ID or User ID missing");

      return res.status(400).json({
        ok: false,
        error: "Invalid join request"
      });
    }

    console.log("Join request received");
    console.log("Chat ID:", request.chat.id);
    console.log("User ID:", request.from.id);

    // Approve Telegram join request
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

    // Check Telegram API response
    if (!telegramResponse.ok || !result.ok) {
      console.error("TELEGRAM APPROVAL FAILED:", result);

      return res.status(502).json({
        ok: false,
        error: result.description || "Telegram approval failed"
      });
    }

    console.log(
      "SUCCESS: Join request approved for user:",
      request.from.id
    );

    return res.status(200).json({
      ok: true,
      message: "Join request approved successfully"
    });

  } catch (error: any) {
    console.error("WEBHOOK ERROR:", error?.message || error);

    return res.status(500).json({
      ok: false,
      error: error?.message || "Webhook processing failed"
    });
  }
}
