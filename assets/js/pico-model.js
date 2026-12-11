// Ideal model evaluated at the low end of the prototype's measured range.
export const tauSeconds = 1.076;
export const chargeFraction = seconds => 1 - Math.exp(-seconds / tauSeconds);
