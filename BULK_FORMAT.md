# HINA CLOSET 一括登録仕様 v1

ZIP直下に manifest.json、model.png、images/ 以下の商品PNGを格納する。UTF-8 JSON。ZIPは標準STOREまたはDEFLATE、40MB以下、展開合計48MB以下、各ファイル8MB以下、最大40エントリ。商品最大20件。

```json
{
  "version": 1,
  "packageId": "winter-003-v1",
  "coordinate": {
    "name": "冬のガーリーコーデ",
    "season": "冬",
    "description": "冬の推し活におすすめ。",
    "image": "model.png"
  },
  "items": [
    {
      "key": "tops",
      "name": "リボンニット",
      "cat": "トップス",
      "sub": "ニット",
      "position": "上半身",
      "layer": 20,
      "color": "ピンク",
      "season": "冬",
      "description": "リボンがアクセントのニット。",
      "sizes": {"肩幅": 32, "着丈": 45, "袖丈": 58},
      "image": "images/tops.png"
    },
    {"key": "reuse-knit", "existingId": 49}
  ]
}
```

上記は形式説明用であり実際の商品構成ではない。既存IDは登録前に確認する。packageId はパッケージ固有の英小文字・数字・ハイフン8〜64文字。再試行時は変更しない。商品keyはパッケージ内で一意。カテゴリ・サブカテゴリは categories.js に従う。季節は春・夏・秋・冬・通年または空文字。寸法はcmの正数、仮想サイズ。価格は全商品無料。商品画像は実際の透過PNGで、人体や白縁を目視確認する。モデル画像はPNG、透過不要。

管理者ログイン後 bulk-admin.html でZIPを選択し確認して公開する。現行試作は複数コミット方式であり、商品とコーデの完全な原子性は保証しない。途中失敗時は同一ZIPで再試行する。並行登録は避ける。実機検証前に本番利用しない。
