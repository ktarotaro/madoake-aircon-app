# 窓開け／エアコン判断アプリ

室内外の温湿度・降水データから「窓を開ける／エアコン／どちらでもいい」を自動判断するアプリ。判断ロジック・アルゴリズム設計を主眼にしたポートフォリオ／自分専用ツール。

## 仕組み

```
SwitchBot 温湿度計（室内）──┐
                            ├─ Vercel（15分おき）─ data ブランチの data/latest.json
気象庁アメダス（屋外・札幌）──┘
```

Vercel Schedules（[`web/vercel.json`](web/vercel.json)）が15分おきに `/api/poll` を呼び、室内外のデータを取得して[判断ロジック](web/lib/logic.js)で判定し、結果を `data` ブランチの `data/latest.json` に保存します。`main` に保存しないのは、更新のたびにWeb版が作り直されるのを防ぐためです。

## 判断ロジック

部屋と外を、それぞれ「寒い（18℃未満）」「ちょうどいい」「蒸し暑い（不快指数70超）」に分けて決める。

1. 部屋が蒸し暑い：雨や雪がなく、外が蒸し暑くなく、湿気も入らないなら → 「窓を開ける」。そうでなければ → 「エアコン（冷房・除湿）」
2. 部屋が寒い：雨や雪がなく、外が18℃以上なら → 「窓を開ける」。そうでなければ → 「暖房」
3. 部屋がちょうどいい → 「どちらでもいい」
4. CO2が1000ppmをこえたら、見出しと説明は換気を優先する

画面と通知には、窓をどうするかを答える見出し（`judgmentLabel`）と説明（`reason`）を出す。

詳細な計算式は [`web/lib/logic.js`](web/lib/logic.js) を参照。

## 開発

```bash
npm run list-devices  # SwitchBotのデバイスID一覧を取得
npm test               # テスト
```

`.env.example` を `.env` にコピーし、`SWITCHBOT_TOKEN` / `SWITCHBOT_SECRET` を設定してください（[SwitchBot API](https://github.com/OpenWonderLabs/SwitchBotAPI) のトークン・シークレット）。
