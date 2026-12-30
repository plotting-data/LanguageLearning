import type { LangPack } from '../types';
import { nounDrill } from './drills/noun.view';

// 德文語言包：有哪些內容檔、哪些練習、主要練哪種模式、怎麼猜預設的語音。

export const dePack: LangPack = {
  id: 'de',
  name: '德文',
  files: {
    noun: 'nouns',
    verb: 'verbs',
    case: 'cases',
    order: 'orders',
    time: 'times',
    number: 'numbers',
    sentence: 'sentences',
    grammar: 'grammar',
    error: 'errors',
  },
  planFile: 'plan',
  // 1B 會加：動詞反射、格填空、語序、時間、數字。
  drills: [nounDrill],
  // LEARNING.md「轉移」：德文＝打字與說（課堂）。
  mainMode: 'type',
  speech: {
    locale: 'de-DE',
    // 預設用女聲：名字裡有這些字的優先。
    prefer: ['Anna', 'Petra', 'Helena', 'Marlene', 'Vicki', 'Katja', 'Katrin', 'Sabine', 'female', 'Frau'],
    avoid: ['Markus', 'Hans', 'Stefan', 'Yannick', 'Viktor', 'Martin', 'Conrad', 'Reed', 'Grandpa', 'Eddy', 'Rocko', 'male', 'Mann'],
    sample: 'Guten Tag! Ich lerne Deutsch.',
  },
};

export default dePack;
