// Topics where a wrong word can hurt someone: they need real sources, a note, and a professional.
export const touchesHealth = (s: string) => /\b(health|fitness|workout|exercis\w*|injur\w*|diet|nutrition|sleep|pain|recovery|medical|kettlebell|stretch\w*|knees?|back pain|supplement\w*)\b/i.test(s);
export const touchesMoney = (s: string) => /\b(money|budgeting|(?:household|monthly|family) budget|emergency fund|invest\w*|tax\w*|insur\w*|loan|salary|income|savings?|debt|pension|mortgage)\b/i.test(s);
export const needsCare = (s: string) => touchesHealth(s) || touchesMoney(s);
