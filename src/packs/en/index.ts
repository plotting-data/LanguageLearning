import { chunkDrill } from '../shared/chunk.view';
import { listenDrill } from '../shared/listen.view';
import type { LangPack } from '../types';

// 英文語言包。目標是開口：教課時接得上話、把話說得圓潤，之後是開會（docs/ARCHITECTURE.md 第 23 節）。
// 整個語言沒有要打字的地方。
// - 複習兩種題混著出：「說出口」（看情境、或先聽對方講一句，說出口再看示範）和「聽懂」（先聽一句，想意思）。
// - 聽讀那一段對話：每個人一個聲音；聽完用英文說大意；之後同一段換使用者說，輪到自己時只給情境。
// - 第三步是說一句。
// 內容分幾種類型（教課、開會），用共通欄位 sets 標；語言首頁可以照類型挑範圍來練。
// 沒有字表：點一行看到的是那一行的中文和說明，不是逐字的註解。

export const enPack: LangPack = {
  id: 'en',
  name: '英文',
  files: {
    // 要說得出口的說法：一個說法配幾個場合，輪著出。
    chunk: 'chunks',
    // 聽得懂就好的句子。
    phrase: 'phrases',
    text: 'texts',
  },
  // 照這個順序列在英文首頁。
  drills: [
    chunkDrill({ id: 'en.chunk', label: '說出口', lang: 'en', browseBy: ['sets'] }),
    listenDrill({ id: 'en.listen', label: '聽懂', lang: 'en', browseBy: ['sets'] }),
  ],
  // LEARNING.md「轉移」：英文＝說出來。
  mainMode: 'speak',
  // 聽完那一段，用英文說說大意。
  gist: 'target',
  speech: {
    // 使用者選的是英式。清單裡其他地區的英文聲音在設定頁也選得到。
    locale: 'en-GB',
    // 預設的聲音照名字挑：英式的人聲先（有女聲先用女聲），再來是其他地區的人聲。
    // 下載過的高品質版本會排在同名的一般版本前面（src/speech/tts.ts）。
    prefer: [
      'Serena',
      'Kate',
      'Stephanie',
      'Martha',
      'Daniel',
      'Oliver',
      'Arthur',
      'Jamie',
      'Google UK English Female',
      'Google UK English Male',
      'Sonia',
      'Libby',
      'Ryan',
      'Samantha',
      'Ava',
      'Allison',
      'Zoe',
      'Karen',
      'Moira',
      'Tessa',
      'Google US English',
    ],
    // 對話裡其他說話者用的聲音：先挑和主要的聲音差別大的，聽得出是另一個人。
    // 主要的聲音是英式女聲（Martha、下載的 Serena…）時，對方先用英式男聲 Daniel；
    // 主要的就是 Daniel 時，它已經被用掉，對方是下一個：美式的 Samantha，第三個人是澳洲的 Karen。
    cast: [
      'Daniel',
      'Samantha',
      'Karen',
      'Martha',
      'Arthur',
      'Ava',
      'Serena',
      'Kate',
      'Oliver',
      'Allison',
      'Zoe',
      'Jamie',
      'Stephanie',
      'Nicky',
      'Aaron',
      'Moira',
      'Tessa',
      'Catherine',
      'Gordon',
      'Rishi',
      'Google US English',
      'Google UK English Male',
      'Google UK English Female',
    ],
    sample: "Hello! Shall we get started? Take your time, there's no rush.",
  },
  // 沒有字表，不標可理解度。
  coverage: false,
};

export default enPack;
