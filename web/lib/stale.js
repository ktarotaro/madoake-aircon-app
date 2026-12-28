import { config } from "./config.js";

// 数字が古いときに画面へ出す文。新しければ null
export function staleMessage(updatedAt, now = new Date()) {
  const minutes = Math.floor((now.getTime() - new Date(updatedAt).getTime()) / 60000);
  if (!(minutes > config.staleAfterMinutes)) return null;
  const hours = Math.floor(minutes / 60);
  return `数字が古くなっています（${hours}時間以上前）。今の部屋とは違うかもしれません。`;
}
