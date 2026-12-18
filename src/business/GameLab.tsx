import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Button, Tag } from '../components/ui';
import { flipMemoryCard, hideMemoryMismatch, newMemoryGame } from './engines';

export function GameLab() {
  const [seed, setSeed] = useState(7),
    [game, setGame] = useState(() => newMemoryGame(7));
  useEffect(() => {
    if (game.revealed.length !== 2) return;
    const timeout = setTimeout(() => setGame((current) => hideMemoryMismatch(current)), 1000);
    return () => clearTimeout(timeout);
  }, [game.revealed]);
  const complete = game.matched.length === game.deck.length;
  return (
    <section className="biz-card">
      <div className="biz-toolbar">
        <h2>记忆配对</h2>
        <Tag>{game.matched.length / 2} / 6 对</Tag>
        <Tag>{game.moves} 步</Tag>
        <Button
          onClick={() => {
            const next = seed + 1;
            setSeed(next);
            setGame(newMemoryGame(next));
          }}
        >
          <RotateCcw size={15} />
          重新开始
        </Button>
      </div>
      <p className="biz-hint">
        Tab 移动焦点，Enter/空格翻牌。两张不同的卡片会在 1 秒后盖住；洗牌种子为 {seed}，规则可复现。
      </p>
      <div className="biz-game-grid" aria-label="翻牌配对游戏">
        {game.deck.map((symbol, index) => {
          const matched = game.matched.includes(index),
            shown = matched || game.revealed.includes(index);
          return (
            <button
              key={index}
              className={'biz-game-card ' + (matched ? 'matched' : shown ? 'revealed' : '')}
              aria-label={
                '卡片 ' +
                (index + 1) +
                (shown ? '，' + symbol + (matched ? '，已配对' : '') : '，未翻开')
              }
              aria-pressed={shown}
              disabled={matched}
              onClick={() => setGame((current) => flipMemoryCard(current, index))}
            >
              <span>{shown ? symbol : '?'}</span>
              <small>{matched ? '已配对' : '第 ' + (index + 1) + ' 张'}</small>
            </button>
          );
        })}
      </div>
      <p className="biz-hint" role="status">
        {complete
          ? '完成！你用 ' + game.moves + ' 步找到了全部 6 对。'
          : game.revealed.length === 2
            ? '这一对不同，请记住位置。'
            : '已找到 ' + game.matched.length / 2 + ' 对。'}
      </p>
    </section>
  );
}
