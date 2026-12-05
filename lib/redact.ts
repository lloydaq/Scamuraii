/**
 * Removes anything that looks like a number someone read out (an OTP, PIN, account or Aadhaar number)
 * before text is stored. The drill never asks for these, but a parent might start saying one anyway.
 */
export function redactNumbers(text: string): string {
  return text.replace(/\d(?:[\s.-]?\d){3,}/g, "[number removed]").replace(/[०-९೦-೯](?:[\s.-]?[०-९೦-೯]){3,}/g, "[number removed]");
}
