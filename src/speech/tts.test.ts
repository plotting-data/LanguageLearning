import { describe, expect, it, vi } from 'vitest';
import { FRENCH_VOICES, GERMAN_VOICES, createMockSpeech } from './mock';
import { ROBOTIC_VOICES, castVoices, createTts, guessVoice, isRoboticVoice, sameLocale, voiceGrade, voicesFor, type VoiceInfo } from './tts';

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
  const FR = { locale: 'fr-FR', prefer: ['Premium', 'Enhanced', 'Audrey', 'Thomas', 'Amélie'], avoid: ['Eddy', 'Flo', 'Grandma', 'Grandpa', 'Reed', 'Rocko', 'Sandy', 'Shelley'] };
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
    expect(guessVoice(french([['Amélie', 'fr-CA'], ['Thomas', 'fr-FR']]), FR)?.name).toBe('Thomas');
    // Jacques 是法文（法國）那一組機械聲裡的一個：法國只剩它的時候，用加拿大的人聲。
    expect(guessVoice(french([['Amélie', 'fr-CA'], ['Jacques', 'fr-FR']]), FR)?.name).toBe('Amélie');
    expect(guessVoice(french([['Amélie', 'fr-CA'], ['Eddy (French (Canada))', 'fr-CA']]), FR)?.name).toBe('Amélie');
  });
});

describe('機械聲和高品質的聲音', () => {
  const list = (names: [string, string][]) => voicesFor(names.map(([n, l]) => info(n, l)), 'de-DE');
  // 德文語言包的迴避名單只列了那一組裡的四個；另外四個要靠共用的名單擋。
  const DE_HINTS = { locale: 'de-DE', prefer: ['Anna', 'Petra'], avoid: ['Markus', 'Reed', 'Grandpa', 'Eddy', 'Rocko'] };

  it('isRoboticVoice：那一組的八個名字，後面帶語言的說明也認得；只是開頭像的名字不算', () => {
    for (const name of ROBOTIC_VOICES) {
      expect(isRoboticVoice(name), name).toBe(true);
      expect(isRoboticVoice(`${name} (Deutsch (Deutschland))`), name).toBe(true);
      expect(isRoboticVoice(`${name}（德文（德國））`), name).toBe(true);
    }
    for (const name of ['Anna', 'Florence', 'Sandra', 'Reeda', 'Shelleyne', 'Thomas', 'Google Deutsch', 'Grandmaster']) expect(isRoboticVoice(name), name).toBe(false);
    // 名單是照名字的開頭比的：名字裡面剛好有那幾個字的人聲不算。
    for (const name of ['Morgan', 'Organist', 'Frederik', 'Kathya', 'Alberto', 'Samantha', 'Daniel', 'Kyoko', 'Amélie', 'Mónica']) expect(isRoboticVoice(name), name).toBe(false);
  });

  it('名單有三種：每個語言都有的那一組（法文（法國）的是 Jacques，不是 Reed）、英文舊的合成聲音、英文搞笑的聲音', () => {
    for (const name of ['Jacques', 'Reed', 'Fred', 'Junior', 'Kathy', 'Ralph', 'Albert', 'Bad News', 'Good News', 'Zarvox', 'Whisper']) expect(isRoboticVoice(name), name).toBe(true);
    expect(ROBOTIC_VOICES).toHaveLength(28);
    expect(new Set(ROBOTIC_VOICES).size).toBe(28);
  });

  it('給整個 voice 的話也看識別碼：是那一組的就算，名字沒列到也擋得到；人聲的識別碼不受影響', () => {
    expect(isRoboticVoice({ name: '新的名字', uri: 'com.apple.eloquence.de-DE.Neu' })).toBe(true);
    expect(isRoboticVoice({ name: 'Anna', uri: 'com.apple.voice.compact.de-DE.Anna' })).toBe(false);
    expect(isRoboticVoice({ name: 'Thomas', uri: 'com.apple.voice.compact.fr-FR.Thomas' })).toBe(false);
    // 有些瀏覽器的識別碼就是名字：照名字判斷。
    expect(isRoboticVoice({ name: 'Jacques', uri: 'Jacques' })).toBe(true);
    expect(isRoboticVoice({ name: 'Anna', uri: 'Anna' })).toBe(false);
    // 舊一點的系統上人聲的識別碼也是 com.apple.speech.synthesis.voice 開頭，所以不拿它來判斷。
    expect(isRoboticVoice({ name: 'Samantha', uri: 'com.apple.speech.synthesis.voice.samantha' })).toBe(false);
  });

  it('法文（法國）沒有 Thomas 的裝置：不會因為偏好名單挑到 Jacques', () => {
    const fr = { locale: 'fr-FR', prefer: ['Thomas', 'Amélie'], avoid: [] };
    const only = voicesFor([info('Eddy (French (France))', 'fr-FR'), info('Jacques', 'fr-FR'), info('Amélie', 'fr-CA')], 'fr-FR');
    expect(guessVoice(only, fr)?.name).toBe('Amélie');
  });

  it('美式英文：清單照字母排第一個是 Albert，挑到的是人聲', () => {
    const en = voicesFor(['Albert', 'Bad News', 'Bahh', 'Eddy (English (US))', 'Fred', 'Junior', 'Kathy', 'Ralph', 'Samantha', 'Zarvox'].map((name) => info(name, 'en-US')), 'en-US');
    expect(guessVoice(en, { locale: 'en-US', prefer: [], avoid: [] })?.name).toBe('Samantha');
  });

  it('voiceGrade：下載的高品質聲音，名字照系統的語言顯示', () => {
    expect(voiceGrade('Petra (Premium)')).toBe(0);
    expect(voiceGrade('Petra（高級）')).toBe(0);
    expect(voiceGrade('Anna (Enhanced)')).toBe(1);
    expect(voiceGrade('Anna（優化）')).toBe(1);
    // 蘋果繁體中文的說明把這一級叫「提高品質」。
    expect(voiceGrade('Anna（提高品質）')).toBe(1);
    expect(voiceGrade('Anna')).toBe(2);
  });

  it('voiceGrade：給整個 voice 的話先看識別碼中間那一段，看不出來才看名字', () => {
    // 這四種是 2027-01-01 在開發的 Mac 上用 Safari 的引擎看到的樣子（上面兩級照蘋果文件的寫法）。
    expect(voiceGrade({ name: 'Anna', uri: 'com.apple.voice.premium.de-DE.Anna' })).toBe(0);
    expect(voiceGrade({ name: 'Anna', uri: 'com.apple.voice.enhanced.de-DE.Anna' })).toBe(1);
    expect(voiceGrade({ name: 'Anna', uri: 'com.apple.voice.compact.de-DE.Anna' })).toBe(2);
    expect(voiceGrade({ name: 'Meijia', uri: 'com.apple.voice.super-compact.zh-TW.Meijia' })).toBe(3);
    // 舊一點的系統是另一種寫法。
    expect(voiceGrade({ name: 'Anna', uri: 'com.apple.ttsbundle.Anna-premium' })).toBe(0);
    expect(voiceGrade({ name: 'Anna', uri: 'com.apple.ttsbundle.Anna-compact' })).toBe(2);
    // 識別碼說是一般的，就不管名字裡有什麼字。
    expect(voiceGrade({ name: 'Anna (Enhanced)', uri: 'com.apple.voice.compact.de-DE.Anna' })).toBe(2);
    // 識別碼就是名字的瀏覽器（Chrome）：照名字。
    expect(voiceGrade({ name: 'Anna (Enhanced)', uri: 'Anna (Enhanced)' })).toBe(1);
    expect(voiceGrade({ name: 'Anna', uri: 'Anna' })).toBe(2);
    expect(voiceGrade({ name: 'Anna' })).toBe(2);
  });

  it('下載的高品質聲音：偏好名單沒列到、名字也認不出來是哪一級，還是比內建的先', () => {
    const anna = { uri: 'com.apple.voice.compact.de-DE.Anna', name: 'Anna', lang: 'de-DE', local: true };
    const petra = { uri: 'com.apple.voice.enhanced.de-DE.Petra', name: 'Petra（某一種寫法）', lang: 'de-DE', local: true };
    const viktor = { uri: 'com.apple.voice.premium.de-DE.Viktor', name: 'Viktor（另一種寫法）', lang: 'de-DE', local: true };
    const hints = { locale: 'de-DE', prefer: ['Anna'], avoid: ['Markus'] };
    expect(guessVoice([anna, petra], hints)?.name).toBe('Petra（某一種寫法）');
    // 最高的那一級比提高品質的那一級先。
    expect(guessVoice([anna, petra, viktor], hints)?.name).toBe('Viktor（另一種寫法）');
    // 同一級裡，偏好名單上的先。
    const annaBetter = { ...anna, uri: 'com.apple.voice.enhanced.de-DE.Anna' };
    expect(guessVoice([petra, annaBetter], hints)?.uri).toBe('com.apple.voice.enhanced.de-DE.Anna');
    // 在迴避名單上的，下載了也不會自己挑它。
    expect(guessVoice([anna, petra], { ...hints, avoid: ['Petra'] })?.name).toBe('Anna');
    // 別的地區下載的，不會贏過對的地區內建的。
    expect(guessVoice(voicesFor([{ ...petra, lang: 'de-AT' }, anna], 'de-DE'), hints)?.name).toBe('Anna');
    // 機械聲不管哪一級都不挑。
    const eddy = { uri: 'com.apple.eloquence.de-DE.Eddy', name: 'Eddy', lang: 'de-DE', local: true };
    expect(guessVoice([eddy, anna], hints)?.name).toBe('Anna');
  });

  it('sameLocale：地區代碼不分大小寫和底線；同語言不同地區不算', () => {
    expect(sameLocale('de-DE', 'de_de')).toBe(true);
    expect(sameLocale('fr-FR', 'fr-CA')).toBe(false);
    expect(sameLocale('de', 'de-DE')).toBe(false);
  });

  it('沒列在語言包迴避名單上的機械聲也不會被挑到', () => {
    // 原本偏好的都沒有時，會挑到清單裡第一個不在迴避名單上的：Flo。
    expect(guessVoice(list([['Eddy (Deutsch (Deutschland))', 'de-DE'], ['Flo (Deutsch (Deutschland))', 'de-DE'], ['Grandma (Deutsch (Deutschland))', 'de-DE'], ['Google Deutsch', 'de-DE']]), DE_HINTS)?.name).toBe('Google Deutsch');
    // 人聲只剩迴避名單上的那一個：還是用它，不用機械聲。
    expect(guessVoice(list([['Flo (Deutsch (Deutschland))', 'de-DE'], ['Sandy (Deutsch (Deutschland))', 'de-DE'], ['Markus', 'de-DE']]), DE_HINTS)?.name).toBe('Markus');
  });

  it('同樣在偏好名單上：下載的高品質版本排在一般的前面', () => {
    expect(guessVoice(list([['Anna', 'de-DE'], ['Petra (Premium)', 'de-DE']]), DE_HINTS)?.name).toBe('Petra (Premium)');
    expect(guessVoice(list([['Anna', 'de-DE'], ['Anna (Enhanced)', 'de-DE']]), DE_HINTS)?.name).toBe('Anna (Enhanced)');
    expect(guessVoice(list([['Anna（優化）', 'de-DE'], ['Petra（高級）', 'de-DE'], ['Anna', 'de-DE']]), DE_HINTS)?.name).toBe('Petra（高級）');
    // 高品質但不在偏好名單上的（男聲）不會搶在前面。
    expect(guessVoice(list([['Markus (Premium)', 'de-DE'], ['Anna', 'de-DE']]), DE_HINTS)?.name).toBe('Anna');
    // 偏好的都沒有：不在迴避名單上的裡面，高品質的先。
    expect(guessVoice(list([['Google Deutsch', 'de-DE'], ['Viktor (Enhanced)', 'de-DE']]), DE_HINTS)?.name).toBe('Viktor (Enhanced)');
  });

  it('這個語言只有機械聲：用第一個；別的地區有人聲就用那一個', () => {
    expect(guessVoice(list([['Eddy (Deutsch (Deutschland))', 'de-DE'], ['Flo (Deutsch (Deutschland))', 'de-DE']]), DE_HINTS)?.name).toBe('Eddy (Deutsch (Deutschland))');
    expect(guessVoice(list([['Eddy (Deutsch (Deutschland))', 'de-DE'], ['Leonie', 'de-AT']]), DE_HINTS)?.name).toBe('Leonie');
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

describe('castVoices：對話裡每個說話者一個聲音', () => {
  const list = (names: [string, string][]) => voicesFor(names.map(([n, l]) => info(n, l)), 'en-GB');
  const named = (voices: VoiceInfo[], name: string) => voices.find((v) => v.name === name);
  const names = (voices: VoiceInfo[]) => voices.map((v) => v.name);
  const CAST = ['Samantha', 'Daniel', 'Karen'];
  // 蘋果裝置的英文清單照字母排：Albert、Eddy 不是人聲。
  const APPLE: [string, string][] = [
    ['Albert', 'en-US'],
    ['Daniel', 'en-GB'],
    ['Eddy (English (UK))', 'en-GB'],
    ['Karen', 'en-AU'],
    ['Moira', 'en-IE'],
    ['Samantha', 'en-US'],
  ];

  it('第 0 個是主要的聲音；其他人照名單的順序挑別的人聲', () => {
    const voices = list(APPLE);
    expect(names(castVoices(voices, named(voices, 'Daniel'), CAST, 3))).toEqual(['Daniel', 'Samantha', 'Karen']);
    // 主要的聲音換成 Samantha：名單上的下一個是 Daniel。
    expect(names(castVoices(voices, named(voices, 'Samantha'), CAST, 3))).toEqual(['Samantha', 'Daniel', 'Karen']);
  });

  it('名單上沒有的人聲排在後面，照清單的順序；機械聲不挑', () => {
    const voices = list(APPLE);
    expect(names(castVoices(voices, named(voices, 'Daniel'), ['Serena'], 4))).toEqual(['Daniel', 'Karen', 'Moira', 'Samantha']);
    expect(names(castVoices(voices, named(voices, 'Daniel'), CAST, 4))).toEqual(['Daniel', 'Samantha', 'Karen', 'Moira']);
  });

  it('同一個人的另一個版本不算第二個聲音；下載的高品質版本先挑', () => {
    const voices = list([
      ['Daniel', 'en-GB'],
      ['Daniel (Enhanced)', 'en-GB'],
      ['Samantha', 'en-US'],
      ['Samantha（優化音質）', 'en-US'],
    ]);
    expect(names(castVoices(voices, named(voices, 'Daniel'), CAST, 2))).toEqual(['Daniel', 'Samantha（優化音質）']);
    // 只有兩個人：第三個說話者輪回主要的聲音，不會拿同一個人的另一個版本來充數。
    expect(names(castVoices(voices, named(voices, 'Daniel (Enhanced)'), CAST, 3))).toEqual(['Daniel (Enhanced)', 'Samantha（優化音質）', 'Daniel (Enhanced)']);
  });

  it('人聲不夠分就輪著用；只有主要的那一個時，每個人都是它', () => {
    const two = list([['Daniel', 'en-GB'], ['Samantha', 'en-US'], ['Albert', 'en-US']]);
    expect(names(castVoices(two, named(two, 'Daniel'), CAST, 4))).toEqual(['Daniel', 'Samantha', 'Daniel', 'Samantha']);
    const one = list([['Daniel', 'en-GB'], ['Eddy (English (UK))', 'en-GB'], ['Albert', 'en-US']]);
    expect(names(castVoices(one, named(one, 'Daniel'), CAST, 3))).toEqual(['Daniel', 'Daniel', 'Daniel']);
  });

  it('使用者自己選了機械聲當主要的：其他人還是人聲', () => {
    const voices = list(APPLE);
    expect(names(castVoices(voices, named(voices, 'Eddy (English (UK))'), CAST, 2))).toEqual(['Eddy (English (UK))', 'Samantha']);
  });

  it('沒有主要的聲音（清單還沒來、或這個語言沒有聲音）：空的', () => {
    expect(castVoices([], undefined, CAST, 2)).toEqual([]);
    expect(castVoices(list(APPLE), undefined, CAST, 2)).toEqual([]);
    expect(castVoices(list(APPLE), named(list(APPLE), 'Daniel'), CAST, 0)).toEqual([]);
  });
});

describe('createTts：對話裡其他說話者的聲音', () => {
  const ENGLISH = [
    { name: 'Albert', lang: 'en-US' },
    { name: 'Daniel', lang: 'en-GB' },
    { name: 'Eddy (English (UK))', lang: 'en-GB' },
    { name: 'Karen', lang: 'en-AU' },
    { name: 'Samantha', lang: 'en-US' },
  ];
  const EN = { locale: 'en-GB', rate: 1, hints: { prefer: ['Daniel'] } };
  const CAST = ['Samantha', 'Karen'];

  it('slot 是第幾個說話者：第 1 個起用別的人聲；第 0 個、或沒給，是主要的聲音', () => {
    const mock = createMockSpeech(ENGLISH);
    const tts = createTts(mock.env);
    tts.speakNow('one', { ...EN, cast: CAST });
    tts.speakNow('two', { ...EN, cast: CAST, slot: 0 });
    tts.speakNow('three', { ...EN, cast: CAST, slot: 1 });
    tts.speakNow('four', { ...EN, cast: CAST, slot: 2 });
    expect(mock.spoken.map((u) => u.voice)).toEqual(['Daniel', 'Daniel', 'Samantha', 'Karen']);
    // 每一句的語言都是語言包的那一個：換的只是聲音。
    expect(new Set(mock.spoken.map((u) => u.lang))).toEqual(new Set(['en-GB']));
  });

  it('沒有給 cast：slot 不看，每一句都是主要的聲音（德文、法文就是這樣）', () => {
    const mock = createMockSpeech(ENGLISH);
    const tts = createTts(mock.env);
    tts.speakNow('one', { ...EN, slot: 1 });
    tts.speakNow('two', { ...EN, slot: 2 });
    expect(mock.spoken.map((u) => u.voice)).toEqual(['Daniel', 'Daniel']);
  });

  it('使用者自己選的聲音是主要的：其他人讓開，不會和它同一個', () => {
    const mock = createMockSpeech(ENGLISH);
    const tts = createTts(mock.env);
    tts.speakNow('one', { ...EN, voiceUri: 'uri:Samantha', cast: CAST });
    tts.speakNow('two', { ...EN, voiceUri: 'uri:Samantha', cast: CAST, slot: 1 });
    expect(mock.spoken.map((u) => u.voice)).toEqual(['Samantha', 'Karen']);
  });

  it('連播（enqueue）也照 slot 換聲音', () => {
    const mock = createMockSpeech(ENGLISH);
    const tts = createTts(mock.env);
    tts.speakNow('one', { ...EN, cast: CAST, slot: 1 });
    tts.enqueue('two', { ...EN, cast: CAST });
    tts.enqueue('three', { ...EN, cast: CAST, slot: 1 });
    expect(mock.spoken.map((u) => u.voice)).toEqual(['Samantha', 'Daniel', 'Samantha']);
  });

  it('這個語言只有一個人聲：每個說話者都是它，不會落到機械聲', () => {
    const mock = createMockSpeech([{ name: 'Daniel', lang: 'en-GB' }, { name: 'Eddy (English (UK))', lang: 'en-GB' }, { name: 'Albert', lang: 'en-US' }]);
    const tts = createTts(mock.env);
    tts.speakNow('one', { ...EN, cast: CAST, slot: 1 });
    tts.speakNow('two', { ...EN, cast: CAST, slot: 2 });
    expect(mock.spoken.map((u) => u.voice)).toEqual(['Daniel', 'Daniel']);
  });

  it('voice 清單還沒載入：照念，讓瀏覽器依語言自己挑', () => {
    const mock = createMockSpeech([]);
    const tts = createTts(mock.env);
    expect(tts.speakNow('one', { ...EN, cast: CAST, slot: 1 })).toBe('spoken');
    expect(mock.spoken).toEqual([{ text: 'one', lang: 'en-GB', rate: 1, voice: null }]);
  });
});
