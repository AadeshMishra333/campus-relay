// The catalogue is fictional. Times are minutes after midnight in local campus time.
export const tracks = {
  build: 'Build skills',
  career: 'Explore careers',
  community: 'Meet people',
};

export const events = [
  { id: 'prototype', title: 'Prototype Sprint', kind: 'Workshop', location: 'Maker Lab', start: 600, end: 660, track: 'build' },
  { id: 'mentor', title: 'Mentor Coffee', kind: 'Meetup', location: 'Student Commons', start: 630, end: 675, track: 'career' },
  { id: 'design', title: 'Design for Everyone', kind: 'Talk', location: 'Studio Hall', start: 670, end: 715, track: 'community' },
  { id: 'deploy', title: 'Ship Your First Site', kind: 'Workshop', location: 'Maker Lab', start: 690, end: 750, track: 'build' },
  { id: 'portfolio', title: 'Portfolio Office Hours', kind: 'Clinic', location: 'Studio Hall', start: 760, end: 805, track: 'career' },
  { id: 'open-demo', title: 'Open Demo Circle', kind: 'Showcase', location: 'Student Commons', start: 805, end: 855, track: 'community' },
  { id: 'club', title: 'Club Mixer', kind: 'Meetup', location: 'Student Commons', start: 865, end: 905, track: 'community' },
];
