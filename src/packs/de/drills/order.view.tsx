import { useState } from 'preact/hooks';
import type { Drill, DrillViewProps } from '../../types';
import type { OrderItem } from '../schema';
import { orderLogic, type OrderPayload, type OrderResponse } from './order.logic';
import '../../drill.css';
import './drills.css';

// 語序的畫面：點下面的字塊排到上面；點上面的字塊拿回去。不用鍵盤。

function OrderView({ q, phase, verdict, onAnswer }: DrillViewProps<OrderPayload, OrderResponse>) {
  const p = q.payload;
  const asking = phase === 'ask';
  // 排好的字塊（p.tokens 的索引，照點的順序）。跟著題目走：換題就清空。
  const [draft, setDraft] = useState<{ qid: string; picked: number[] }>({ qid: q.qid, picked: [] });
  const picked = draft.qid === q.qid ? draft.picked : [];
  const setPicked = (next: number[]) => setDraft({ qid: q.qid, picked: next });
  const built = picked.map((i) => p.tokens[i] as string);
  const complete = picked.length === p.tokens.length;

  return (
    <div class="drill order">
      <p class="drill-kind">語序 · 點字塊排成句子</p>
      <p class="drill-prompt order-zh">{p.zh}</p>
      {p.hint && <p class="drill-sub">{p.hint}</p>}

      <div class={`order-built${asking ? '' : verdict?.ok ? ' ok' : ' bad'}`} lang="de" role="group" aria-label="排好的句子">
        {picked.length === 0 ? (
          <span class="order-empty">{asking ? '點下面的字塊' : '（沒有作答）'}</span>
        ) : (
          picked.map((tokenIndex, position) => (
            <button
              key={tokenIndex}
              type="button"
              class="chip placed"
              disabled={!asking}
              aria-label={asking ? `拿掉 ${p.tokens[tokenIndex]}` : undefined}
              onClick={() => setPicked(picked.filter((_, k) => k !== position))}
            >
              {p.tokens[tokenIndex]}
            </button>
          ))
        )}
      </div>

      {asking ? (
        <>
          <div class="order-pool" lang="de" role="group" aria-label="字塊">
            {p.tokens.map((token, tokenIndex) => {
              const used = picked.includes(tokenIndex);
              return (
                <button
                  key={tokenIndex}
                  type="button"
                  class={`chip${used ? ' used' : ''}`}
                  disabled={used}
                  onClick={() => setPicked([...picked, tokenIndex])}
                >
                  {token}
                </button>
              );
            })}
          </div>
          <div class="row">
            <button type="button" class="btn pri wide" disabled={!complete} onClick={() => onAnswer(built)}>
              檢查
            </button>
            <button type="button" class="btn" disabled={picked.length === 0} onClick={() => setPicked([])}>
              清除
            </button>
            <button type="button" class="btn" onClick={() => onAnswer(built)}>
              不知道
            </button>
          </div>
        </>
      ) : (
        verdict && (
          <div class={`drill-result ${verdict.ok ? 'ok' : 'bad'}`} role="status">
            <p class="drill-verdict">{verdict.ok ? '✓ 正確' : '✗ 正確是'}</p>
            <p class="drill-answer de" lang="de">
              {p.answer}
            </p>
            {p.alt.length > 0 && (
              <p class="drill-extra">
                也可以：
                <span class="de" lang="de">
                  {p.alt.join(' ／ ')}
                </span>
              </p>
            )}
            {verdict.note && <p class="drill-note">{verdict.note}</p>}
          </div>
        )
      )}
    </div>
  );
}

export const orderDrill: Drill<OrderItem, OrderPayload, OrderResponse> = { ...orderLogic, render: OrderView };
