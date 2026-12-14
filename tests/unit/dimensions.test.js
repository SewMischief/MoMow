import { describe, it, expect } from 'vitest';
import { FIELD, halfWidth, goalX, endLineX } from '../../src/arenas/football/dimensions.js';

const ft = (yd) => yd * 3;
const inch = (yd) => yd * 36;

describe('football field dimensions match the rulebook table', () => {
  it('field of play is 100 x 53.3 yd with 10 yd end zones', () => {
    expect(FIELD.playLength).toBe(100);
    expect(ft(FIELD.width)).toBeCloseTo(160);
    expect(goalX).toBe(50);
    expect(endLineX).toBe(60);
    expect(halfWidth).toBeCloseTo(26.667, 2);
  });
  it('line widths', () => {
    expect(ft(FIELD.borderWidth)).toBeCloseTo(6);
    expect(inch(FIELD.goalLineWidth)).toBeCloseTo(8);
    expect(inch(FIELD.yardLineWidth)).toBeCloseTo(4);
    expect(inch(FIELD.minDrawWidth)).toBeLessThanOrEqual(6);
  });
  it('hash marks are 70 ft 9 in from each sideline and 18 ft 6 in apart', () => {
    const { fromSideline, apart, length } = FIELD.hash;
    expect(ft(fromSideline)).toBeCloseTo(70.75);
    expect(ft(apart)).toBeCloseTo(18.5);
    expect(fromSideline * 2 + apart).toBeCloseTo(FIELD.width);
    expect(ft(length)).toBeCloseTo(2);
  });
  it('numbers and goal posts', () => {
    expect(ft(FIELD.numbers.height)).toBeCloseTo(6);
    expect(FIELD.numbers.bottomFromSideline).toBe(12);
    expect(ft(FIELD.goalPost.crossbarHeight)).toBeCloseTo(10);
    expect(ft(FIELD.goalPost.uprightsApart)).toBeCloseTo(18.5);
    expect(ft(FIELD.goalPost.uprightAbove)).toBeCloseTo(35);
  });
});
