export const initialSpoolPart = 'payoff';

export const spoolParts = {
  payoff: {
    marker: 'SafeSpool_Payoff',
    accent: '#53c9fe',
    description: 'The blue supply reel feeds cable toward the dancer pulleys.',
  },
  guidance: {
    marker: 'SafeSpool_Guidance',
    accent: '#60edbb',
    description: 'The dancer takes up slack. The traverse guides the cable across the receiving reel.',
  },
  takeup: {
    marker: 'SafeSpool_Takeup',
    accent: '#ffad62',
    description: 'The orange receiving reel winds the cable across its width.',
  },
};

export function spoolStill(part) {
  return part === initialSpoolPart ? 'safespool' : `safespool-${part}`;
}
