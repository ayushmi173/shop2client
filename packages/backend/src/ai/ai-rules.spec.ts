import { classifyIntake, scrubPersonalData } from './ai-rules';

const catalog = [
  { id: 'plumber-id', name: 'Plumber', slug: 'plumber' },
  { id: 'electrician-id', name: 'Electrician', slug: 'electrician' },
  { id: 'ac-id', name: 'AC Technician', slug: 'ac-technician' },
];

describe('classifyIntake', () => {
  it('matches a Hinglish plumbing issue to a profession in the catalog', () => {
    const result = classifyIntake('Bathroom ka tap leak ho raha hai', catalog);
    expect(result.professionSlug).toBe('plumber');
    expect(result.urgency).toBe('NORMAL');
  });

  it('recognizes Devanagari trade terms', () => {
    const result = classifyIntake('नल से पानी लीक हो रहा है', catalog);
    expect(result.professionSlug).toBe('plumber');
  });

  it('asks for clarification when the service is unclear', () => {
    const result = classifyIntake('kuch kharab ho gaya hai', catalog);
    expect(result.professionSlug).toBeNull();
    expect(result.questions.length).toBeGreaterThan(0);
  });

  it('marks deterministic immediate hazards as emergency', () => {
    const result = classifyIntake(
      'Kitchen mein gas leak ki smell aa rahi hai',
      catalog,
    );
    expect(result.urgency).toBe('EMERGENCY');
  });

  it('marks explicit urgency without inventing a trade', () => {
    const result = classifyIntake('Please help immediately', catalog);
    expect(result.urgency).toBe('URGENT');
    expect(result.professionSlug).toBeNull();
  });
});

describe('scrubPersonalData', () => {
  it('redacts emails and phone-like number strings before local inference', () => {
    expect(scrubPersonalData('Call 98765 43210 or a@b.com')).toBe(
      'Call [phone] or [email]',
    );
  });
});
