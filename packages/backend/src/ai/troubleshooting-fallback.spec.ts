import {
  fallbackTroubleshooting,
  troubleshootingUnavailableNote,
} from './troubleshooting-fallback';
import { sanitizeTroubleshooting } from './troubleshooting';

const SLUGS = [
  'plumber',
  'electrician',
  'ac-technician',
  'carpenter',
  'painter',
  'home-cleaning',
  'gardener',
  'laundry',
  'mechanic',
];

describe('fallbackTroubleshooting', () => {
  it('returns safe preset steps for known professions in both languages', () => {
    for (const slug of SLUGS) {
      for (const language of ['en', 'hi']) {
        const guidance = fallbackTroubleshooting(slug, language);
        expect(guidance).not.toBeNull();
        expect(guidance!.steps.length).toBeGreaterThanOrEqual(2);
        // The preset text must pass the same safety filter as model output.
        expect(
          sanitizeTroubleshooting(guidance, { urgency: 'NORMAL' }),
        ).toEqual(guidance);
      }
    }
  });

  it('shows steps without a model call', () => {
    const guidance = fallbackTroubleshooting('plumber', 'en');
    expect(guidance?.steps.map((step) => step.title)).toContain(
      'Turn the tap fully off',
    );
    expect(guidance?.followUp).toContain('plumber');
    expect(fallbackTroubleshooting('plumber', 'hi')?.steps[0].title).toContain(
      'नल',
    );
  });

  it('returns nothing for an unknown profession', () => {
    expect(fallbackTroubleshooting(null, 'en')).toBeNull();
    expect(fallbackTroubleshooting('unknown-trade', 'en')).toBeNull();
  });
});

describe('troubleshootingUnavailableNote', () => {
  it('gives a short note in the user language', () => {
    expect(troubleshootingUnavailableNote('en')).toContain(
      'A professional can check it safely',
    );
    expect(troubleshootingUnavailableNote('hi')).toContain('पेशेवर');
  });
});
