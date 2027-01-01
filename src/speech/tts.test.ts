import { describe, expect, it, vi } from 'vitest';
import { FRENCH_VOICES, GERMAN_VOICES, createMockSpeech } from './mock';
import { createTts, guessVoice, voicesFor, type VoiceInfo } from './tts';

const DE = { locale: 'de-DE', rate: 1 };
const HINTS = { locale: 'de-DE', prefer: ['Anna', 'Petra', 'Helena'], avoid: ['Markus', 'Eddy', 'Grandpa'] };

function info(name: string, lang: string): VoiceInfo {
  return { uri: `uri:${name}`, name, lang, local: true };
}

describe('voicesFor', () => {
  it('只留這個語言的；完全相符的地區排前面', () => {
    const all = [info('Leonie', 'de-AT'), info('Samantha', 'en-US'), info('Anna', 'de-DE'), info('Markus', 'de-DE')];
    expect(voicesFor(all, 'de-DE').map((v) => v.name)).toEqual(['Anna', 'Markus', 'Leonie']);
  });

  it('Android 的 de_DE 寫法也認得', () => {
    expect(voicesFor([info('Deutsch', 'de_DE')], 'de-DE')).toHaveLength(1);
  });

  it('沒有這個語言就是空的', () => {
    expect(voicesFor([info('Samantha', 'en-US')], 'de-DE')).toEqual([]);
  });
});

describe('guessVoice', () => {
  const list = (names: [string, string][]) => voicesFor(names.map(([n, l]) => info(n, l)), 'de-DE');

  it('先找偏好的名字，照偏好的順序', () => {
    expect(guessVoice(list([['Markus', 'de-DE'], ['Helena', 'de-DE'], ['Anna', 'de-DE']]), HINTS)?.name).toBe('Anna');
    expect(guessVoice(list([['Markus', 'de-DE'], ['Helena', 'de-DE']]), HINTS)?.name).toBe('Helena');
  });

  it('名字帶後綴也認得', () => {
    expect(guessVoice(list([['Markus', 'de-DE'], ['Anna (Enhanced)', 'de-DE']]), HINTS)?.name).toBe('Anna (Enhanced)');
  });

  it('沒有偏好的，就挑不在迴避名單裡的', () => {
    expect(guessVoice(list([['Markus', 'de-DE'], ['Google Deutsch', 'de-DE']]), HINTS)?.name).toBe('Google Deutsch');
  });

  it('都在迴避名單裡，就用該語言第一個', () => {
    expect(guessVoice(list([['Markus', 'de-DE'], ['Eddy', 'de-DE']]), HINTS)?.name).toBe('Markus');
  });

  it('完全相符的地區優先於同語言其他地區', () => {
    expect(guessVoice(list([['Anna', 'de-AT'], ['Markus', 'de-DE']]), HINTS)?.name).toBe('Markus');
  });

  it('只有其他地區時也能用', () => {
    expect(guessVoice(list([['Leonie', 'de-AT']]), HINTS)?.name).toBe('Leonie');
  });

  it('沒有 voice 就是 undefined', () => {
    expect(guessVoice([], HINTS)).toBeUndefined();
  });
});

describe('guessVoice：法文（蘋果裝置的清單照字母排，最前面是那一組機械聲）', () => {
  const FR = { locale: 'fr-FR', prefer: ['Premium', 'Enhanced', 'Audrey', 'Thomas', 'Jacques', 'Amélie'], avoid: ['Eddy', 'Flo', 'Grandma', 'Grandpa', 'Reed', 'Rocko', 'Sandy', 'Shelley'] };
  const french = (names: [string, string][]) => voicesFor(names.map(([n, l]) => info(n, l)), 'fr-FR');
  const apple = voicesFor(FRENCH_VOICES.map((v) => info(v.name, v.lang)), 'fr-FR');

  it('清單的第一個是機械聲，照名字挑到的是自然的那一個', () => {
    expect(apple[0]?.name).toBe('Eddy (French (France))');
    expect(guessVoice(apple, FR)?.name).toBe('Thomas');
  });

  it('下載過高品質的聲音：先用它', () => {
    expect(guessVoice(french([['Eddy (French (France))', 'fr-FR'], ['Thomas', 'fr-FR'], ['Audrey (Enhanced)', 'fr-FR']]), FR)?.name).toBe('Audrey (Enhanced)');
    expect(guessVoice(french([['Thomas', 'fr-FR'], ['Thomas (Premium)', 'fr-FR']]), FR)?.name).toBe('Thomas (Premium)');
  });

  it('偏好的都沒有：挑第一個不在迴避名單裡的', () => {
    expect(guessVoice(french([['Eddy (French (France))', 'fr-FR'], ['Flo (French (France))', 'fr-FR'], ['Google français', 'fr-FR'], ['Sandy (French (France))', 'fr-FR']]), { ...FR, prefer: [] })?.name).toBe('Google français');
  });

  it('法國的聲音優先於加拿大的；只有加拿大的也能用', () => {
    expect(guessVoice(french([['Amélie', 'fr-CA'], ['Jacques', 'fr-FR']]), FR)?.name).toBe('Jacques');
    expect(guessVoice(french([['Amélie', 'fr-CA'], ['Eddy (French (Canada))', 'fr-CA']]), FR)?.name).toBe('Amélie');
  });
});

describe('createTts', () => {
  it('列出這個語言的 voice', () => {
    const tts = createTts(createMockSpeech(GERMAN_VOICES).env);
    expect(tts.supported).toBe(true);
    expect(tts.voices('de-DE').map((v) => v.name)).toEqual(['Eddy (Deutsch (Deutschland))', 'Anna', 'Markus', 'Leonie']);
    expect(tts.voices('es-ES').map((v) => v.name)).toEqual(['Mónica']);
    expect(tts.voices('ja-JP')).toEqual([]);
  });

  it('speakNow：設好語言、語速、指定的 voice', () => {
    const mock = createMockSpeech(GERMAN_VOICES);
    const tts = createTts(mock.env);
    expect(tts.speakNow('der Tisch', { locale: 'de-DE', rate: 0.75, voiceUri: 'uri:Anna' })).toBe('spoken');
    expect(mock.spoken).toEqual([{ text: 'der Tisch', lang: 'de-DE', rate: 0.75, voice: 'Anna' }]);
  });

  it('沒指定 voice，或指定的不在這台裝置上：用這個語言的第一個', () => {
    const mock = createMockSpeech(GERMAN_VOICES);
    const tts = createTts(mock.env);
    tts.speakNow('eins', DE);
    tts.speakNow('zwei', { ...DE, voiceUri: 'uri:不存在' });
    expect(mock.spoken.map((s) => s.voice)).toEqual(['Eddy (Deutsch (Deutschland))', 'Eddy (Deutsch (Deutschland))']);
  });

  it('有給名字的線索：指定的 voice 不能用時照線索挑，不是用第一個', () => {
    const mock = createMockSpeech(GERMAN_VOICES);
    const tts = createTts(mock.env);
    const hints = { prefer: ['Anna'], avoid: ['Eddy', 'Markus'] };
    tts.speakNow('eins', { ...DE, hints });
    tts.speakNow('zwei', { ...DE, voiceUri: 'uri:不存在', hints });
    // 指定的能用就用指定的，線索不蓋過它。
    tts.speakNow('drei', { ...DE, voiceUri: 'uri:Markus', hints });
    expect(mock.spoken.map((s) => s.voice)).toEqual(['Anna', 'Anna', 'Markus']);
  });

  it('指定的 voice 是別的語言：不用它', () => {
    const mock = createMockSpeech(GERMAN_VOICES);
    const tts = createTts(mock.env);
    tts.speakNow('der Tisch', { ...DE, voiceUri: 'uri:Samantha' });
    expect(mock.spoken[0]?.voice).toBe('Eddy (Deutsch (Deutschland))');
  });

  it('speakNow 會打斷正在念的；沒在念的時候不叫 cancel', () => {
    const mock = createMockSpeech(GERMAN_VOICES);
    const tts = createTts(mock.env);
    tts.speakNow('eins', DE);
    expect(mock.cancels).toBe(0);
    tts.speakNow('zwei', DE);
    expect(mock.cancels).toBe(1);
    mock.finish();
    tts.speakNow('drei', DE);
    expect(mock.cancels).toBe(1);
  });

  it('enqueue 接在後面，不打斷', () => {
    const mock = createMockSpeech(GERMAN_VOICES);
    const tts = createTts(mock.env);
    tts.speakNow('eins', DE);
    tts.enqueue('zwei', DE);
    tts.enqueue('drei', DE);
    expect(mock.cancels).toBe(0);
    expect(mock.spoken.map((s) => s.text)).toEqual(['eins', 'zwei', 'drei']);
  });

  it('onStart、onEnd：每一句開始和結束各通知一次（連播靠它知道念到哪）', () => {
    const mock = createMockSpeech(GERMAN_VOICES);
    const tts = createTts(mock.env);
    const log: string[] = [];
    const on = (name: string) => ({ ...DE, onStart: () => log.push(`${name} 開始`), onEnd: () => log.push(`${name} 結束`) });
    tts.speakNow('eins', on('eins'));
    tts.enqueue('zwei', on('zwei'));
    expect(log).toEqual([]);
    mock.begin();
    mock.finish();
    mock.begin();
    mock.finish();
    expect(log).toEqual(['eins 開始', 'eins 結束', 'zwei 開始', 'zwei 結束']);
    expect(mock.queued()).toEqual([]);
  });

  it('被打斷或取消的句子也算結束，而且只通知一次', () => {
    const mock = createMockSpeech(GERMAN_VOICES);
    const tts = createTts(mock.env);
    let ended = 0;
    tts.speakNow('eins', { ...DE, onEnd: () => ended++ });
    tts.enqueue('zwei', { ...DE, onEnd: () => ended++ });
    tts.cancel();
    expect(ended).toBe(2);
    mock.finish();
    expect(ended).toBe(2);

    tts.speakNow('drei', { ...DE, onEnd: () => ended++ });
    tts.speakNow('vier', DE); // 打斷 drei
    expect(ended).toBe(3);
  });

  it('cancel：有東西在念或排隊才去叫瀏覽器停；沒在念就不叫（有些 Safari 會連下一句一起取消）', () => {
    const mock = createMockSpeech(GERMAN_VOICES);
    const tts = createTts(mock.env);
    tts.cancel();
    expect(mock.cancels).toBe(0);

    tts.speakNow('eins', DE);
    tts.enqueue('zwei', DE);
    tts.cancel();
    expect(mock.cancels).toBe(1);
    expect(mock.queued()).toEqual([]);

    // 停了之後再叫一次：已經沒有東西在念。
    tts.cancel();
    expect(mock.cancels).toBe(1);

    // 念完之後也一樣。
    tts.speakNow('drei', DE);
    mock.finish();
    tts.cancel();
    expect(mock.cancels).toBe(1);
  });

  it('沒有語音、或沒有東西要念：不會有任何通知', () => {
    const mock = createMockSpeech([{ name: 'Samantha', lang: 'en-US' }]);
    const tts = createTts(mock.env);
    const onEnd = vi.fn();
    expect(tts.speakNow('eins', { ...DE, onEnd })).toBe('no-voice');
    expect(tts.speakNow('   ', { ...DE, onEnd })).toBe('empty');
    expect(onEnd).not.toHaveBeenCalled();
  });

  it('iOS：speakNow 之後才算解鎖；enqueue 不算', () => {
    const mock = createMockSpeech(GERMAN_VOICES);
    const tts = createTts(mock.env);
    expect(tts.unlocked).toBe(false);
    tts.enqueue('eins', DE);
    expect(tts.unlocked).toBe(false);
    tts.speakNow('zwei', DE);
    expect(tts.unlocked).toBe(true);
  });

  it('這台裝置沒有該語言的 voice：不發聲，回報 no-voice，不丟錯', () => {
    const mock = createMockSpeech([{ name: 'Samantha', lang: 'en-US' }]);
    const tts = createTts(mock.env);
    expect(tts.speakNow('der Tisch', DE)).toBe('no-voice');
    expect(mock.spoken).toEqual([]);
    expect(tts.unlocked).toBe(false);
  });

  it('voice 清單還沒載入：照念，讓瀏覽器依語言自己挑', () => {
    const mock = createMockSpeech([]);
    const tts = createTts(mock.env);
    expect(tts.voicesLoaded()).toBe(false);
    expect(tts.speakNow('der Tisch', DE)).toBe('spoken');
    expect(mock.spoken).toEqual([{ text: 'der Tisch', lang: 'de-DE', rate: 1, voice: null }]);
  });

  it('空字串不念', () => {
    const mock = createMockSpeech(GERMAN_VOICES);
    expect(createTts(mock.env).speakNow('   ', DE)).toBe('empty');
    expect(mock.spoken).toEqual([]);
  });

  it('瀏覽器不支援語音：不丟錯', () => {
    const tts = createTts({ synth: undefined, createUtterance: undefined, setInterval: () => 0, clearInterval: () => {} });
    expect(tts.supported).toBe(false);
    expect(tts.voices('de-DE')).toEqual([]);
    expect(tts.speakNow('der Tisch', DE)).toBe('unsupported');
    expect(() => tts.cancel()).not.toThrow();
  });

  it('voiceschanged 之後清單更新並通知', () => {
    const mock = createMockSpeech([]);
    const tts = createTts(mock.env);
    const onVoices = vi.fn();
    tts.onVoices(onVoices);
    expect(tts.voices('de-DE')).toEqual([]);
    mock.setVoices(GERMAN_VOICES, true);
    expect(onVoices).toHaveBeenCalledTimes(1);
    expect(tts.voices('de-DE')).toHaveLength(4);
    expect(tts.voicesLoaded()).toBe(true);
  });

  it('瀏覽器沒發 voiceschanged：靠輪詢補抓，抓到就通知', () => {
    const mock = createMockSpeech([], { events: false });
    const tts = createTts(mock.env);
    const onVoices = vi.fn();
    tts.onVoices(onVoices);
    mock.tick();
    expect(onVoices).not.toHaveBeenCalled();
    mock.setVoices(GERMAN_VOICES);
    mock.tick();
    expect(onVoices).toHaveBeenCalledTimes(1);
    mock.tick();
    expect(onVoices).toHaveBeenCalledTimes(1);
  });

  it('輪詢只跑開頭一小段時間', () => {
    const mock = createMockSpeech([]);
    createTts(mock.env);
    expect(mock.polling()).toBe(true);
    for (let i = 0; i < 12; i++) mock.tick();
    expect(mock.polling()).toBe(false);
  });

  it('取消訂閱後不再通知', () => {
    const mock = createMockSpeech([]);
    const tts = createTts(mock.env);
    const onVoices = vi.fn();
    const off = tts.onVoices(onVoices);
    off();
    mock.setVoices(GERMAN_VOICES, true);
    expect(onVoices).not.toHaveBeenCalled();
  });
});
