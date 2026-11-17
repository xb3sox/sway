/**
 * Telegram companion helpers. Pure parsing (unit-testable) plus a thin
 * send wrapper. Privacy rule: notifications never include conversation
 * content unless the user explicitly opted in — defaults share counts,
 * statuses and actions only.
 */

export interface ParsedTelegramCommand {
  chatId: string;
  senderId?: string;
  chatType?: string;
  username?: string;
  command:
    | "start"
    | "status"
    | "pause"
    | "resume"
    | "plans"
    | "summary"
    | "approve"
    | "reject"
    | "help"
    | "unknown";
  args: string[];
}

export const parseTelegramCommand = (
  text: string,
): ParsedTelegramCommand["command"] => {
  const normalized = text.trim().toLowerCase().replace(/@\w+$/, "");
  const known = [
    "start",
    "status",
    "pause",
    "resume",
    "plans",
    "summary",
    "approve",
    "reject",
    "help",
  ];

  return (known.find((c) => normalized === `/${c}`) ??
    "unknown") as ParsedTelegramCommand["command"];
};

export const parseTelegramUpdate = (
  update: unknown,
): ParsedTelegramCommand | null => {
  const u = update as {
    message?: {
      chat?: { id?: number | string; username?: string; type?: string };
      from?: { id?: number | string };
      text?: string;
    };
  };
  const chatId = u.message?.chat?.id;
  const text = u.message?.text;

  if (chatId == null || typeof text !== "string") {
    return null;
  }

  const parts = text.trim().split(/\s+/);
  // Telegram autocompletes commands as /command@bot — strip the mention even
  // when arguments follow.
  const command = parseTelegramCommand(parts[0]?.replace(/@\w+$/, "") ?? "");

  return {
    chatId: String(chatId),
    senderId:
      u.message?.from?.id != null ? String(u.message.from.id) : undefined,
    chatType: u.message?.chat?.type,
    username: u.message?.chat?.username,
    command,
    args: parts.slice(1),
  };
};

export const sendTelegramMessage = async (
  chatId: string,
  text: string,
): Promise<{ ok: boolean; error?: string }> => {
  const token = process.env.TELEGRAM_BOT_TOKEN;

  if (!token) {
    return { ok: false, error: "Telegram bot is not configured." };
  }

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text }),
      },
    );

    return response.ok
      ? { ok: true }
      : { ok: false, error: `Telegram API returned ${response.status}` };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Network error",
    };
  }
};
