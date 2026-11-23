export const typedPetInput = (promptText: string): string | null => {
  const match = /^\/pet(?:\s+([\s\S]*))?$/.exec(promptText.trim());
  return match ? (match[1] ?? '') : null;
};
