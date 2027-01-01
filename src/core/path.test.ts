import { describe, expect, it } from 'vitest';
import { pathPlan, type MainMode } from './path';

describe('主模式怎麼排三步', () => {
  it('要會用的語言（德文是 type）：複習出 say 那一軸，聽讀要開口，第三步說一句', () => {
    for (const mode of ['type', 'speak'] satisfies MainMode[]) {
      expect(pathPlan(mode)).toEqual({ axis: 'say', produce: true, third: 'say' });
    }
  });

  it('聽和讀為主的語言（法文是 listen）：複習出 read 那一軸，聽讀不用開口，第三步去看一段', () => {
    for (const mode of ['listen', 'read'] satisfies MainMode[]) {
      expect(pathPlan(mode)).toEqual({ axis: 'read', produce: false, third: 'out' });
    }
  });
});
