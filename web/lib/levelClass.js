// 判定結果の色名（green / yellow / red）と、画面で使う色のクラスの対応。色の値は app/globals.css にある
const names = { green: "success", yellow: "warning", red: "danger" };

export function levelText(color) {
  return names[color] ? `text-${names[color]}` : "text-body";
}

export function levelBadge(color) {
  return `badge text-white ${names[color] ? `bg-${names[color]}` : "bg-primary"}`;
}
