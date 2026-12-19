
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).json({ ok: true });
  }

  try {
    const update = req.body;

    if (update && update.chat_member) {
      const event = update.chat_member;

      const oldStatus = event.old_chat_member?.status;
      const newStatus = event.new_chat_member?.status;
      const user = event.new_chat_member?.user;

      const wasMember = ["member", "administrator", "creator"].includes(oldStatus);
      const isMember = ["member", "administrator", "creator"].includes(newStatus);

      if (!wasMember && isMember) {
        console.log("NEW TELEGRAM MEMBER:", {
          user_id: user?.id,
          username: user?.username || null,
          chat_id: event.chat?.id,
          chat_title: event.chat?.title,
          joined_at: event.date
        });
      }
    }

    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error("WEBHOOK ERROR:", error);
    return res.status(200).json({ ok: true });
  }
}
