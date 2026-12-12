/*
 * 添付ファイル（kintone のファイルの API）。kintone.api はファイルを送れないので fetch で送る：画面のセッションで認証し、
 * X-Requested-With ヘッダーと、POST には CSRF トークン（__REQUEST_TOKEN__）をつける
 */
const HEADERS = { 'X-Requested-With': 'XMLHttpRequest' };

/** 一時保管領域にアップロードして、ファイルキーを受け取る（レコードに添付しないと 3 日で消える） */
export async function upload(name: string, data: Blob): Promise<string> {
  const form = new FormData();
  form.append('__REQUEST_TOKEN__', kintone.getRequestToken());
  form.append('file', data, name);
  const res = await fetch('/k/v1/file.json', { method: 'POST', headers: HEADERS, body: form });
  if (!res.ok) throw new Error(`アップロードできませんでした（${res.status}）`);
  return ((await res.json()) as { fileKey: string }).fileKey;
}

/**
 * 添付済みのファイルを残す：レコードの取得で得たファイルキーはダウンロードにしか使えないので、ダウンロードして
 * アップロードし直す（同じ名前のファイル＝同じ日に作り直した見積書は、新しいほうだけにする）
 */
export async function keepFiles(files: kintone.fieldTypes.File['value'], replacing: string): Promise<{ fileKey: string }[]> {
  const keep = files.filter((f) => f.name !== replacing);
  return Promise.all(
    keep.map(async (f) => {
      const res = await fetch(`/k/v1/file.json?fileKey=${encodeURIComponent(f.fileKey)}`, { headers: HEADERS });
      if (!res.ok) throw new Error(`${f.name} をダウンロードできませんでした（${res.status}）`);
      return { fileKey: await upload(f.name, await res.blob()) };
    }),
  );
}
