// Spotting cooking times in recipe steps.
import { describe, expect, it } from 'vitest';
import { clock, timersIn } from './timers';

const secs = (s: string) => timersIn(s).map((t) => t.seconds);

describe('timers in a step', () => {
  it('finds minutes, hours and seconds', () => {
    expect(secs('Simmer for 20 minutes, stirring.')).toEqual([1200]);
    expect(secs('Bake 1 hour.')).toEqual([3600]);
    expect(secs('Microwave 45 seconds')).toEqual([45]);
    expect(secs('Air fry at 400°F for 10 mins')).toEqual([600]);
    expect(secs('Rest 5m, then slice')).toEqual([300]);
  });

  it('uses the short end of a range', () => {
    expect(secs('Roast 20-25 minutes until golden')).toEqual([1200]);
    expect(secs('Cook 8 to 10 min')).toEqual([480]);
  });

  it('reads hours and a half, and hours with minutes', () => {
    expect(secs('Braise 1 1/2 hours')).toEqual([5400]);
    expect(secs('Slow cook for 2 and a half hours')).toEqual([9000]);
    expect(secs('Bake 1 hour 15 minutes')).toEqual([4500]);
    expect(secs('Chill for an hour')).toEqual([3600]);
    expect(secs('Leave for 1.5 hrs')).toEqual([5400]);
  });

  it('finds more than one time, once each', () => {
    expect(secs('Boil 10 minutes, drain, then bake 25 minutes. Rest 10 minutes.')).toEqual([600, 1500]);
    expect(timersIn('Bake 1 hour 15 minutes')[0]!.label).toBe('1 hr 15 min');
  });

  it('ignores things that are not times', () => {
    expect(secs('Add 2 slices of bread and 3 cups of milk')).toEqual([]);
    expect(secs('Preheat the oven to 350°F')).toEqual([]);
    expect(secs('Season to taste')).toEqual([]);
  });

  it('shows a running clock', () => {
    expect(clock(65)).toBe('1:05');
    expect(clock(3725)).toBe('1:02:05');
    expect(clock(-3)).toBe('0:00');
  });
});
