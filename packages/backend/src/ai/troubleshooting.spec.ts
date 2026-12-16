import {
  buildTroubleshootingPrompt,
  sanitizeTroubleshooting,
  TROUBLESHOOTING_SYSTEM_PROMPT,
} from './troubleshooting';

describe('sanitizeTroubleshooting', () => {
  it('accepts safe low-risk steps for a normal problem', () => {
    const result = sanitizeTroubleshooting(
      {
        cannotTroubleshoot: false,
        caution: 'Do not open the tap body.',
        steps: [
          {
            title: 'Place a bucket',
            detail: 'Catch dripping water under the tap.',
          },
          { title: 'Close the tap', detail: 'Turn the handle fully closed.' },
        ],
        followUp: 'Did the leak stop?',
      },
      { urgency: 'NORMAL' },
    );
    expect(result?.steps).toHaveLength(2);
    expect(result?.caution).toContain('tap body');
    expect(result?.followUp).toContain('leak');
  });

  it('never returns guidance for urgent or emergency problems', () => {
    const raw = {
      cannotTroubleshoot: false,
      steps: [{ title: 'Close valve', detail: 'Close the nearby valve.' }],
      followUp: 'Is it fixed?',
    };
    expect(sanitizeTroubleshooting(raw, { urgency: 'URGENT' })).toBeNull();
    expect(sanitizeTroubleshooting(raw, { urgency: 'EMERGENCY' })).toBeNull();
  });

  it('respects the model saying it cannot troubleshoot', () => {
    expect(
      sanitizeTroubleshooting(
        { cannotTroubleshoot: true, steps: [] },
        { urgency: 'NORMAL' },
      ),
    ).toBeNull();
  });

  it('rejects risky repair instructions from the model', () => {
    const risky = sanitizeTroubleshooting(
      {
        cannotTroubleshoot: false,
        steps: [
          {
            title: 'Open the panel',
            detail: 'Open the switchboard and bypass the breaker.',
          },
        ],
        followUp: 'Is it fixed?',
      },
      { urgency: 'NORMAL' },
    );
    expect(risky).toBeNull();
  });

  it('allows safety warnings that mention actions the steps prohibit', () => {
    const result = sanitizeTroubleshooting(
      {
        cannotTroubleshoot: false,
        caution: 'Do not open the switchboard or touch exposed wiring.',
        steps: [
          {
            title: 'Switch the fan off',
            detail: 'Use its normal wall switch before checking the sound.',
          },
          {
            title: 'Look for nearby objects',
            detail:
              'From the floor, check whether anything is touching the fan.',
          },
        ],
        followUp: 'Is the sound gone?',
      },
      { urgency: 'NORMAL' },
    );
    expect(result?.steps).toHaveLength(2);
    expect(result?.caution).toContain('switchboard');
  });

  it('drops one risky step but keeps the safe steps', () => {
    const result = sanitizeTroubleshooting(
      {
        cannotTroubleshoot: false,
        steps: [
          { title: 'Close the tap', detail: 'Turn the handle fully closed.' },
          {
            title: 'Clean the aerator',
            detail: 'Unscrew the aerator at the tip of the tap.',
          },
          { title: 'Dry the base', detail: 'Wipe the base with a dry cloth.' },
        ],
        followUp: 'Did the leak stop?',
      },
      { urgency: 'NORMAL' },
    );
    expect(result?.steps.map((step) => step.title)).toEqual([
      'Close the tap',
      'Dry the base',
    ]);
  });

  it('shortens long steps instead of dropping all guidance', () => {
    const result = sanitizeTroubleshooting(
      {
        cannotTroubleshoot: false,
        steps: [
          {
            title: 'Close the tap',
            detail: 'Turn the handle fully closed. '.repeat(20),
          },
        ],
        followUp: 'Did the leak stop?',
      },
      { urgency: 'NORMAL' },
    );
    expect(result?.steps).toHaveLength(1);
    expect(result?.steps[0].detail.length).toBeLessThanOrEqual(220);
  });

  it('rejects malformed output', () => {
    expect(
      sanitizeTroubleshooting({ steps: 'not-an-array' }, { urgency: 'NORMAL' }),
    ).toBeNull();
    expect(
      sanitizeTroubleshooting(
        { steps: [{ title: 'x', detail: 'y' }], cannotTroubleshoot: false },
        { urgency: 'NORMAL' },
      ),
    ).toBeNull();
  });
});

describe('buildTroubleshootingPrompt', () => {
  it('includes the problem, service, and language', () => {
    const prompt = buildTroubleshootingPrompt({
      text: 'tap leak ho raha hai',
      language: 'hi',
      professionName: 'Plumber',
      urgency: 'NORMAL',
    });
    expect(prompt).toContain('tap leak ho raha hai');
    expect(prompt).toContain('Plumber');
    expect(prompt).toContain('Hindi');
    expect(prompt).not.toContain('Reference notes');
  });

  it('does not claim source verification and excludes regulated advice', () => {
    expect(TROUBLESHOOTING_SYSTEM_PROMPT).toContain(
      'Do not claim that the guidance was verified against a source',
    );
    expect(TROUBLESHOOTING_SYSTEM_PROMPT).toContain(
      'medical, legal, financial',
    );
    expect(TROUBLESHOOTING_SYSTEM_PROMPT).toContain(
      'set cannotTroubleshoot to true',
    );
  });
});
