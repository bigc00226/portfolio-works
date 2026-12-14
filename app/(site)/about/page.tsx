/* /about — the channel page: the cover, the avatar and name (with the owner's catchphrase and goal), the tabs, then
   概要: the owner's profile (content/profile.ts), this portfolio, why the work is shown as videos, the stages every
   video records, the player's keys — beside the figures, and the latest videos. */
import type { Metadata } from 'next';
import { videos, captureRange } from '@/lib/registry';
import { profile } from '@/content/profile';
import { fieldNav, tileOf, totals } from '@/lib/feed';
import { jdate } from '@/lib/paths';
import { CHANNEL } from '@/lib/brand';
import { Avatar } from '@/components/site/Avatar';
import { VideoTile } from '@/components/site/VideoTile';
import { Browser, Check, Clock, FieldIconOf, Film, Game, Minus } from '@/components/site/icons';

export const metadata: Metadata = { title: '自己紹介・概要', description: `${profile.catch.replace(/❤️/g, '').trim()}。${profile.body[profile.goal]}` };

const STEPS = [
  { title: 'ヒアリング・設計', text: 'ご依頼の内容と現状のサイト・管理画面を確かめ、ページ構成や必要な機能を整理します。', rec: '依頼メモや現状の確認から、そのまま録画しています。' },
  { title: 'デザイン', text: '配色・レイアウト・テーマを決め、PC とスマートフォンの画面を形にします。', rec: 'デザインツールやテーマの設定画面での作業も収録。' },
  { title: '実装', text: 'コード・管理画面の設定・プラグインで、決めた内容を実際に動かします。', rec: '入力の一文字ずつ、途中のミスとその修正まで見えます。' },
  { title: '確認・公開', text: '表示や動作、テスト注文・送信を確かめてから、本番に反映します。', rec: '公開後のチェックまでを収録しています。' },
];
const KEYS: [string[], string][] = [
  [['Space', 'K'], '再生 / 一時停止'],
  [['←', '→'], '5 秒戻る / 進む'],
  [['J', 'L'], '10 秒戻る / 進む'],
  [['0', '9'], '動画の 0〜90% の位置へ'],
  [['C'], '字幕の表示 / 非表示'],
  [['T'], 'シアターモード'],
  [['F'], '全画面'],
  [['Shift+N'], '次の動画'],
  [['/'], '検索ボックスへ'],
];

export default function AboutPage() {
  const n = totals();
  const fields = fieldNav();
  const range = captureRange();
  const from = range && jdate(range[0]), to = range && jdate(range[1]);
  return (
    <div className="channel">
      <div className="ch-cover" aria-hidden="true"><p>仕上がりだけでなく、<br />つくる<em>過程</em>まで。</p></div>
      <header className="ch-head">
        <Avatar size={160} className="ch-av" />
        <div className="ch-info">
          <h1>{CHANNEL.name}</h1>
          <p className="ch-meta"><b>{CHANNEL.handle}</b><span className="sep">•</span>制作動画 {n.videos} 本<span className="sep">•</span>総収録時間 {n.minutes} 分</p>
          <p className="ch-desc"><b className="ch-catch-s">{profile.catch}</b>{profile.body[profile.goal]}<a className="ch-more" href="#profile">自己紹介を読む</a></p>
          <p className="ch-meta">公開中のサイト・デモ {n.sites} 件<span className="sep">•</span>ゲーム {n.games} 本</p>
          <div className="ch-actions">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full page load on purpose (one view per page load, lib/track-client.ts) */}
            <a className="pill strong" href="/">動画を見る</a>
            <a className="pill" href="/sites">制作実績・デモ</a>
          </div>
        </div>
      </header>
      <nav className="ch-tabs" aria-label="チャンネル">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full page load on purpose (one view per page load, lib/track-client.ts) */}
        <a href="/">動画</a><a href="/sites">制作実績・デモ</a><a href="/games">ゲーム</a><a href="/about" aria-current="page">概要</a>
      </nav>

      <div className="ch-body">
        <div className="ch-main">
          <section id="profile" className="ch-profile">
            <p className="ch-catch">{profile.catch}</p>
            <h2>{profile.title}</h2>
            {profile.body.map((p, i) => <p key={i} className={i === profile.goal ? 'ch-goal' : undefined}>{p}</p>)}
          </section>

          <section>
            <h2>このポートフォリオについて</h2>
            <p className="ch-tag">{CHANNEL.tagline}です。</p>
            <p>
              制作実績は、URL やスクリーンショットでご紹介するのが一般的です。けれど、それだけでは「どのように考え、どのように作っているか」までは伝わりません。
              そこで私は、<strong>お客様に最大限ご安心いただいたうえでご依頼いただけるよう、デザインから実装・確認・公開までの作業過程を動画で録画し</strong>、ここに掲載しました。
            </p>
            <p>ご依頼のあと、制作がどのように進むのか。その様子を、ご依頼の前にそのままご確認いただけます。</p>
          </section>

          <section>
            <h2>動画で見せる理由</h2>
            <div className="ch-compare">
              <div>
                <h3>一般的な実績紹介</h3>
                <ul>
                  <li><Minus />完成したページの URL</li>
                  <li><Minus />数枚のスクリーンショット</li>
                  <li><Minus />伝わるのは「仕上がり」だけ</li>
                </ul>
              </div>
              <div className="ours">
                <h3>このポートフォリオ</h3>
                <ul>
                  <li><Check />デザインから公開までの作業を、画面ごと録画</li>
                  <li><Check />ツールの使い方・段取り・確認の手順まで見える</li>
                  <li><Check />途中の修正や、公開後のチェックも収録</li>
                  <li><Check />公開中のデモサイトとゲームは、このサイトで操作できる</li>
                </ul>
              </div>
            </div>
          </section>

          <section id="process">
            <h2>収録している工程</h2>
            <p>どの動画も、ご依頼の確認から公開後のチェックまでを、途中を省かずに録画しています。</p>
            <ol className="ch-steps">
              {STEPS.map((s, i) => (
                <li key={s.title}>
                  <span className="ch-step-no">{String(i + 1).padStart(2, '0')}</span>
                  <div><b>{s.title}</b><p>{s.text}</p><small>{s.rec}</small></div>
                </li>
              ))}
            </ol>
          </section>

          <section>
            <h2>再生ページの操作</h2>
            <dl className="ch-keys">
              {KEYS.map(([k, label]) => (
                <div key={label}><dt>{k.map((x, i) => <kbd key={i}>{x}</kbd>)}</dt><dd>{label}</dd></div>
              ))}
            </dl>
            <p className="ch-note">再生中にマウスを止めると、操作バーとポインターは自動で隠れます。チャプター（説明欄の時刻）を選ぶと、その場面から再生します。広い画面では、動画の説明はプレーヤーの右に出ます。再生ページ全体はスクロールせず、右の列（説明とほかの動画）だけがスクロールします。</p>
          </section>
        </div>

        <aside className="ch-side">
          <h2>統計情報</h2>
          <ul className="ch-stats">
            <li><Film />制作動画 {n.videos} 本</li>
            <li><Clock />総収録時間 {n.minutes} 分</li>
            <li><Browser />公開中のサイト・デモ {n.sites} 件</li>
            <li><Game />ゲーム {n.games} 本</li>
          </ul>
          <h2>分野</h2>
          <ul className="ch-stats">
            {fields.map((f) => (
              <li key={f.key}><span className="g-cat" style={{ '--c': f.color } as React.CSSProperties}><FieldIconOf field={f.key} /></span><a href={`/?field=${f.key}`}>{f.label}</a><small>{f.n} 本</small></li>
            ))}
          </ul>
          {range && <p className="ch-note">制作実績・デモ・ゲームのプレビュー画像は {from === to ? from : `${from}〜${to}`} 時点の画面です。</p>}
        </aside>
      </div>

      <section className="ch-latest">
        <h2>最新の動画</h2>
        <div className="grid">{videos.slice(0, 4).map((v) => <VideoTile key={v.id} t={tileOf(v)} />)}</div>
      </section>
    </div>
  );
}
