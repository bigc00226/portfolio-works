/*
 * 社内ヘルプデスク AI エージェント（自主開発・社員と手順書は架空）— ローカル LLM・ツール呼び出し・評価
 * （shared/kit/dom.js が読む設定）
 * The project is real: tools/snapshots/ai-helpdesk-agent/project/ (Python 3.12, LangGraph, llama-cpp-python serving
 * Qwen3-4B Q4_K_M on the CPU, FastAPI), run at each stage of the video by tools/snapshots/ai-helpdesk-agent/capture.js —
 * every answer, tool call and command output (js/runs.js) and the chat screen's states (js/app-snapshot.js) are the
 * model's real output from those runs.
 */
window.VIDEO = {
  id: 'ai-helpdesk-agent',
  title: '社内ヘルプデスク AI エージェントの開発（ローカル LLM・ツール呼び出し・評価） デモ',
  start: '2026-11-08T21:00',
  open: 'code', active: 'code',
  steps: ['企画とツール', 'ローカル LLM', 'LangGraph のグラフ', '評価（40 問）', 'チャット画面', 'ガードレール', '作り話の番号', 'テスト'],
  intro: {
    kicker: '自主開発 — 社内の IT・総務の問い合わせ窓口',
    brand: 'helpdesk-agent',
    sub: 'Python × LangGraph × llama.cpp（Qwen3-4B・CPU）— ツール呼び出し・権限・評価',
    url: '問い合わせを社外に出さず、手元の LLM がツールを選んで答える（社員・手順書は架空）',
    steps: ['ツール：有給・貸出 PC・手順書・依頼', 'ローカル LLM（llama.cpp・CPU）', 'LangGraph：router → tools → answer', '問い合わせ 40 件で評価', 'チャット画面（FastAPI）', '手順書に紛れた指示への対策', 'pytest'],
  },
  project: { name: 'helpdesk-agent', path: 'C:\\dev\\helpdesk-agent' },
  pins: 'explorer edge chrome:browser vscode:code',
  pages: {
    wp: '<div id="wpPage"></div>',   // the chat screen (js/app-snapshot.js, shared/wordpress/wp-frame.js)
  },
};
