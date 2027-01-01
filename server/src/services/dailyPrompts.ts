const DAILY_PROMPTS = [
  'What small moment today made you pause and smile quietly to yourself?',
  'Describe a sound, scent, or cozy detail from today that you want to remember forever.',
  'If today were a chapter in your 2027 story, what would its title be?',
  'What is one thing you learned today—about the world, your studies, or yourself?',
  'Who crossed your mind today, and what made you think of them?',
  'Write a gentle note of encouragement to the version of you reading this next year.',
  'What felt peaceful today, even if the day was busy?',
  'What challenge did you face today, and how did you handle it?',
  'Describe your favorite corner, drink, or quiet ritual from today.',
  'Which dream on your 2027 list feels a little closer after today?',
  'What conversation stayed with you after it ended?',
  'What ordinary thing today actually felt a little magical?',
  'How did you care for your mind and body today?',
  'What are three quiet things you feel grateful for tonight?',
  'If you could keep one photograph from today in a vintage frame, what would it show?',
];

export function getDailyPrompt(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  const seed = (parts[0] || 2027) * 372 + (parts[1] || 1) * 31 + (parts[2] || 1);
  return DAILY_PROMPTS[Math.abs(seed) % DAILY_PROMPTS.length];
}
