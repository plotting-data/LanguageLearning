import { listenDrill } from '../shared/listen.view';
import type { LangPack } from '../types';
import { FR_GLOSS_RULES, frLexicon } from './lexicon.logic';

// 法文語言包。目標是看懂、聽懂（影視和表演），所以整個語言沒有要打字的地方，也不要求開口：
// - 複習是「聽一句，想意思」（共用的先播音再作答）。
// - 聽讀那一段前面有大意；同一段之後再聽兩次，都不用開口。
// - 第三步是站外的那一步：去看一段。
// 三步怎麼照主模式排在 src/core/path.ts；設計在 docs/ARCHITECTURE.md 第 20 節。

export const frPack: LangPack = {
  id: 'fr',
  name: '法文',
  files: {
    // 聽得懂就好的小句子：複習出的就是這些。
    phrase: 'phrases',
    text: 'texts',
    // 字表：不出題，給文章的點字註解用。
    word: 'words',
  },
  drills: [listenDrill({ id: 'fr.listen', label: '聽懂', lang: 'fr' })],
  // LEARNING.md「轉移」：法文＝聽和讀。
  mainMode: 'listen',
  speech: {
    locale: 'fr-FR',
    // 預設的聲音照名字挑：下載過的高品質聲音先，再來是人聲的那幾個。
    // Jacques 不在裡面：它是法文（法國）那一組機械聲裡的一個（其他語言叫 Reed 的那個位置），不是人聲。
    prefer: ['Premium', 'Enhanced', '高級', '優化', 'Audrey', 'Aurélie', 'Aurelie', 'Marie', 'Thomas', 'Denise', 'Google français', 'Amélie', 'Amelie'],
    // 機械聲有共用的名單擋（src/speech/tts.ts 的 ROBOTIC_VOICES）；這裡列出來只是讓語言包自己看得到。
    avoid: ['Eddy', 'Flo', 'Grandma', 'Grandpa', 'Jacques', 'Reed', 'Rocko', 'Sandy', 'Shelley'],
    sample: 'Bonjour ! Ça va ? On y va.',
  },
  lexicon: frLexicon,
  lexiconTypes: ['word'],
  glossRules: FR_GLOSS_RULES,
  // 字表是點得到註解的字，不是已經會的字：先不標可理解度。
  coverage: false,
};

export default frPack;
