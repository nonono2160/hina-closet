# HINA COS 一括ZIP制作仕様書 Ver.1.0
2026-12-14 / 開発・登録テスト用

## 目的
承認済みオリジナル衣装を完成セットとして登録する。Museはデザインを変更しない。単品公開・単品取り込みは行わない（アプリ連携は未実装）。

## ZIP
1衣装1ZIP。40MiB以下、最大40項目、展開合計48MiB以下、各ファイル8MiB以下。ASCIIファイル名、暗号化なし、storeまたはdeflate。ルートにmanifest.json。商品は最大20点。
- catalog.jpg: 公開写真集、1080×1920推奨、9:16必須。モデル主体、商品単体写真なし。
- model.png: 同一衣装の全身モデル、1080×1440推奨。
- items/*.png: 各商品RGBA透過、1024×1024推奨、人体・背景除去、開口部透過。前開きは必要時別PNG。
- reference_*.png: 制作用資料。登録ZIPには含めない。

## manifest.json
既存HINA CLOSET version 2形式を使用。serviceは必ずcos。packageIdは8〜64文字の小文字英数字・ハイフン、衣装ごとに一意。coordinate.genderはwomen/men/unisex、seasonは春/夏/秋/冬/通年/空文字。coordinate.imageとcatalog必須。itemsは全新規、existingId禁止。
各item: key（1〜40文字の小文字英数字・_・-）、name、cat、sub、gender、season、layer（整数0〜100）、sizes（正の数値cm）、image、position、color、description。必要に応じopenImage。衣類はS/M/L/LLのsizeVariants、靴は女性22.0〜26.0、男性24.0〜29.0を0.5刻み（現実装のunisex靴は女性範囲）。M基準女性160cm、男性170cm。カテゴリ・小分類は現行categories.jsの値を使用。特殊衣装カテゴリ（翼、杖、ウィッグ等）は正式追加まで要相談。
衣類寸法: トップス/アウター=肩幅・着丈・袖丈（明示的袖なし例外）、スカート=ウエスト・総丈、パンツ=ウエスト・股下・総丈、ワンピース=肩幅・着丈・ウエスト、靴=靴サイズ。その他も実寸を記録する。

## 登録
HINA ADMIN /bulk-admin.html でHINA COSを選択、ZIP選択、プレビュー確認、テストモード、確認チェック、公開。現時点は開発ブランチのみで本番登録不可。初回No.001 桜の魔法少女をテスト予定。承認済み公開写真・制作資料を受領後にZIPを作る。
## 未実装
実ZIPによる動作確認、独立公開サイト、15言語、アプリ取り込み、衣装番号・特殊カテゴリの専用検証。現行の重複判定はpackageId単位。
