import type { LangPack } from '../types';
import { caseDrill } from './drills/case.view';
import { nounDrill } from './drills/noun.view';
import { orderDrill } from './drills/order.view';
import { numberDrill, timeDrill } from './drills/readout.view';
import { sentenceDrill } from './drills/sentence.view';
import { verbDrill } from './drills/verb.view';
import { deLexicon } from './lexicon.logic';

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
    text: 'texts',
    // 基礎字表：不出題，給文章的點字註解和可理解度用。
    word: 'words',
  },
  planFile: 'plan',
  // 照這個順序列在德文首頁。
  drills: [nounDrill, verbDrill, caseDrill, orderDrill, timeDrill, numberDrill, sentenceDrill],
  // LEARNING.md「轉移」：德文＝打字與說（課堂）。
  mainMode: 'type',
  speech: {
    locale: 'de-DE',
    // 預設用女聲：名字裡有這些字的優先。
    prefer: ['Anna', 'Petra', 'Helena', 'Marlene', 'Vicki', 'Katja', 'Katrin', 'Sabine', 'female', 'Frau'],
    avoid: ['Markus', 'Hans', 'Stefan', 'Yannick', 'Viktor', 'Martin', 'Conrad', 'Reed', 'Grandpa', 'Eddy', 'Rocko', 'male', 'Mann'],
    sample: 'Guten Tag! Ich lerne Deutsch.',
  },
  lexicon: deLexicon,
  lexiconTypes: ['noun', 'verb', 'word'],
};

export default dePack;
