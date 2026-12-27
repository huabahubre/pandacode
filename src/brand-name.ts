/**
 * The fork's name. The source keeps the upstream name, so upstream changes merge without conflicts; the packaged build
 * swaps it in the window's texts (vite.config.ts), and `notify` swaps it in messages from the native side.
 * Kept: names of upstream services and folders (PandaCode Connect, PandaCode Chats…), credit to the original project,
 * and texts the window compares with the native side's own ("Update PandaCode on", the scheduler and interrupted notes).
 */
const UPSTREAM = /(?<![A-Za-z/\\]|fork of |Original |Update (?=PandaCode on\b)|\[(?=PandaCode was interrupted))PandaCode(?![A-Za-z]| (?:Connect|Chats|Bots|License|task metadata|token saver|scheduler|on GitHub)\b)/g;
export const brandText = (text: string): string => text.replace(UPSTREAM, 'WahCode');
