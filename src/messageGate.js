/** Decide whether a message passes the mention / wake-word gate. */

export function passesWakeGate({ requireBotMention, mentioned, wake }) {
  return !requireBotMention || mentioned || wake;
}
