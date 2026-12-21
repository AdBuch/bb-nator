/** UI navigation intents only; no access or competency decisions here. */
export type WorldAction = 'missions' | 'git' | 'sql' | 'prompt' | 'reviews' | 'learning' | 'journal' | 'ai' | 'smtp';
export type PreviewWorld = 'journal' | 'ai';

export const worldCards = [
  { art: 'ai', action: 'ai', label: 'LEARNING WORLD', title: 'AI Engineering', description: 'LLMs, Embeddings, RAG und Agents.', status: 'Kursübersicht' },
  { art: 'review', action: 'reviews', label: 'TEAMWORK', title: 'Review Arena', description: 'Code prüfen, Feedback geben, besser werden.', status: 'Aufgaben & Reviews' },
  { art: 'journal', action: 'journal', label: 'PERSONAL GROWTH', title: 'Dev Journal', description: 'Reflektieren, dokumentieren und Erkenntnisse teilen.', status: 'Vorschau' },
] as const;

export const smtpSteps = ['EHLO', 'MAIL FROM', 'RCPT TO', 'DATA', 'Nachricht senden', 'QUIT'] as const;
export type SmtpStep = typeof smtpSteps[number];
export const smtpChoices: readonly SmtpStep[] = ['DATA', 'RCPT TO', 'EHLO', 'QUIT', 'MAIL FROM', 'Nachricht senden'];
export const smtpReplies = ['250 Hello', '250 Sender OK', '250 Recipient OK', '354 Start mail input', '250 Message accepted', '221 Bye'] as const;
export function nextSmtpStep(history: readonly SmtpStep[], command: SmtpStep): {history: readonly SmtpStep[]; valid: boolean} {
  return history.length < smtpSteps.length && smtpSteps[history.length] === command
    ? {history: [...history, command], valid: true}
    : {history, valid: false};
}
