# 窓開け／エアコン判断アプリ

室内外の温湿度・降水データから「窓を開ける／エアコン／どちらでもいい」を自動判断するアプリ。判断ロジック・アルゴリズム設計を主眼にしたポートフォリオ／自分専用ツール。

## 仕組み

```
SwitchBot 温湿度計（室内）──┐
                            ├─ GitHub Actions（10分おき）─ data/latest.json
気象庁アメダス（屋外・札幌）──┘
```

GitHub Actionsが10分おきに室内外のデータを取得し、[判断ロジック](src/logic.js)で「窓を開ける／エアコン／どちらでもいい」を計算、結果を [`data/latest.json`](data/latest.json) に保存します。

## 判断ロジック

部屋と外を、それぞれ「寒い（18℃未満）」「ちょうどいい」「蒸し暑い（不快指数70超）」に分けて決める。

1. 部屋が蒸し暑い：雨や雪がなく、外が蒸し暑くなく、湿気も入らないなら → 「窓を開ける」。そうでなければ → 「エアコン（冷房・除湿）」
2. 部屋が寒い：雨や雪がなく、外が18℃以上なら → 「窓を開ける」。そうでなければ → 「暖房」
3. 部屋がちょうどいい → 「どちらでもいい」
4. CO2が1000ppmをこえたら、見出しと説明は換気を優先する

画面と通知には、窓をどうするかを答える見出し（`judgmentLabel`）と説明（`reason`）を出す。

詳細な計算式は [`src/logic.js`](src/logic.js) を参照。

## 開発

```bash
npm run list-devices  # SwitchBotのデバイスID一覧を取得
npm run poll           # 判断を1回実行
```

`.env.example` を `.env` にコピーし、`SWITCHBOT_TOKEN` / `SWITCHBOT_SECRET` を設定してください（[SwitchBot API](https://github.com/OpenWonderLabs/SwitchBotAPI) のトークン・シークレット）。
