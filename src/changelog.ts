// "What's new" in Settings. Add the newest release at the top, and bump the version in package.json to match.
export interface Release {
  version: string;
  date: string;
  notes: string[];
}

export const CHANGELOG: Release[] = [
  {
    version: '0.2.0',
    date: 'November 2026',
    notes: [
      'Make the cats look like yours: pick a coat, eyes and collar for up to three cats, and name them.',
      'New Settings page (the gear on the Kitchen tab) with this list of changes.',
      'Appearance: light or dark theme, five accent colours, and calmer animations.',
      'Tidy up after a test: remove a passport stamp, remove your own cuisines, call off an envelope, or choose who picks next.',
      'The app now offers a reload as soon as a new version is out.',
    ],
  },
  {
    version: '0.1.0',
    date: 'November 2026',
    notes: [
      'Your own accounts and a shared kitchen, joined with a 6-letter code.',
      'Sealed envelopes, the wild card, the lifeline, and the passport with plate photos.',
      'Phone notifications when your partner seals, opens, or calls for help.',
    ],
  },
];

export const LATEST = CHANGELOG[0]!.version;
