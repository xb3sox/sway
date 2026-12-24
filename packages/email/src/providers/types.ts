export interface EmailProviderStrategy {
  send: (args: {
    to: string;
    subject: string;
    text: string;
    html?: string;
    /** Extra message headers, such as List-Unsubscribe. */
    headers?: Record<string, string>;
  }) => Promise<void>;
}
