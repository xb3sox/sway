/**
 * Lightweight language detection for Arabic / English / mixed messages.
 * Arabic script → "ar", otherwise Latin-dominant → "en". Mixed text is
 * classified by the dominant script's character count.
 */
export const detectLanguage = (text: string): "en" | "ar" | "mixed" => {
  const arabic = (text.match(/[\u0600-\u06FF\u0750-\u077F]/g) ?? []).length;
  const latin = (text.match(/[A-Za-z]/g) ?? []).length;

  if (arabic === 0 && latin === 0) {
    return "en";
  }
  if (arabic > 0 && latin > 0) {
    return "mixed";
  }
  return arabic > 0 ? "ar" : "en";
};
