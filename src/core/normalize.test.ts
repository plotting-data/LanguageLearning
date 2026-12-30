import { describe, expect, it } from 'vitest';
import { norm, normLoose, sameLoose } from './normalize';

describe('norm（沿用舊頁面的比對規則）', () => {
  it('小寫、去頭尾空白、連續空白併成一個', () => {
    expect(norm('  Der   Tisch ')).toBe('der tisch');
  });

  it('去掉 . , ! ?', () => {
    expect(norm('Wo ist das Regal?')).toBe('wo ist das regal');
    expect(norm('Tee mag ich, aber Kaffee nicht.')).toBe('tee mag ich aber kaffee nicht');
    expect(norm('Hallo!')).toBe('hallo');
  });

  it('可分動詞的「…」當空白', () => {
    expect(norm('steige … ein')).toBe('steige ein');
    expect(norm('steige…ein')).toBe('steige ein');
  });

  it('去掉標點後不留尾巴的空白', () => {
    expect(norm('Tisch .')).toBe('tisch');
  });

  it('標點前後多打的空白、用三個點代替「…」，都不會多出一格', () => {
    expect(norm('Hallo , du')).toBe('hallo du');
    expect(norm('steige ... ein')).toBe('steige ein');
    expect(norm('Wie bitte ?  Eine was ?')).toBe('wie bitte eine was');
  });

  it('全形空白也算空白', () => {
    expect(norm('der　Tisch')).toBe('der tisch');
  });

  it('拆開的變音符和合起來的一樣', () => {
    expect(norm('Stu\u0308hle')).toBe(norm('Stühle'));
  });

  it('null 和 undefined 當空字串', () => {
    expect(norm(null)).toBe('');
    expect(norm(undefined)).toBe('');
  });
});

describe('normLoose', () => {
  it('ß 可以打 ss', () => {
    expect(normLoose('Straße')).toBe(normLoose('Strasse'));
    expect(sameLoose('heißen', 'heissen')).toBe(true);
  });

  it('ä ö ü 不接受 ae oe ue', () => {
    expect(sameLoose('Stühle', 'Stuehle')).toBe(false);
    expect(sameLoose('können', 'koennen')).toBe(false);
    expect(sameLoose('Stühle', 'Stuhle')).toBe(false);
  });
});
