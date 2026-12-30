# 上流の取り込みとリリースの手順

## ベースにしているバージョン

| | |
|---|---|
| リポジトリ | https://github.com/RyotaUshio/obsidian-pdf-plus |
| バージョン | 0.40.31 |
| コミット | `6a3218b` |

同じ情報を `package.json` の `upstream` にも記録しています。取り込んだら、両方を更新してください。

## 差分を小さく保つための構成

| 場所 | 役割 |
|---|---|
| `src/i18n/index.ts` | 翻訳の仕組み |
| `src/i18n/locales/ja.ts` | 日本語訳。英語の原文がキー |
| `src/enhanced.ts` | Enhanced独自の機能（設定の取り込み、言語切り替え、ガイドなど） |
| `scripts/i18n-check.mjs` | 未翻訳の検出 |

既存のファイルへの変更は、できるだけ `'text'` を `t('text')` で囲むだけにします。独自の機能は `src/enhanced.ts` に書き、既存のファイルからは呼び出すだけにします。

次のものは、互換性のためにオリジナル版と同じ名前のままにしています。変更しないでください。

- `obsidian://pdf-plus` リンク、CSSクラスとCSS変数（`pdf-plus-*`）、Style Settingsの `id: pdf-plus`
- 設定キー、コマンドID、テンプレート変数
- `data.json` に保存する、初期の色名（`Yellow` など）と形式名（`Quote` など）。画面に表示するときだけ翻訳します

## 最初の準備

上流には書き込まないように、push先を無効にします。タグは、このリポジトリのタグと混ざらないように別の場所に取得します。

```bash
git remote add upstream https://github.com/RyotaUshio/obsidian-pdf-plus.git
```

```bash
git remote set-url --push upstream DISABLED
```

```bash
git config remote.upstream.tagOpt --no-tags
```

```bash
git config --add remote.upstream.fetch '+refs/tags/*:refs/upstream-tags/*'
```

## 更新を確認する

```bash
pnpm upstream:check
```

新しい安定版があれば表示します。

## 更新を取り込む

以下の `<version>` は、取り込むバージョンに置き換えてください。

1. 変更内容を確認します。

   ```bash
   git fetch upstream
   ```

   ```bash
   git log --oneline 6a3218b..refs/upstream-tags/<version>
   ```

2. 作業用のブランチで取り込みます。

   ```bash
   git switch -c upstream/<version> main
   ```

   ```bash
   git merge refs/upstream-tags/<version>
   ```

3. 競合を解消します。
   - `README.md`、`manifest.json`、`manifest-beta.json`、`versions.json`、`.github/`：このリポジトリの内容を残します。`minAppVersion` が変わっていないかは確認してください。
   - `src/`：上流の変更を採用し、文字列を `t()` で囲みます。
4. 未翻訳を確認し、`src/i18n/locales/ja.ts` を更新します。

   ```bash
   pnpm i18n:check
   ```

   次の問題を検出します。
   - `ja.ts` に訳がない文字列
   - 使われなくなった訳（上流で原文が変わると、古いキーがここに出ます）
   - `%{...}` の不一致
   - `t()` で囲まれていない表示用の文字列
   - Style Settingsの日本語の不足

   表示用の文字列かどうかは、`setName` や `Notice` などの使われ方から判定しています。特殊な書き方をした文字列は検出できないので、新しい画面は目でも確認してください。

5. ビルドとテストを行います。

   ```bash
   pnpm build && pnpm lint && pnpm test
   ```

6. テスト用の保管庫で動作を確認し、ベースにしているバージョンの記録と `CHANGELOG.md` を更新します。

訳がない文字列は英語で表示されるので、翻訳が残っていても動作には影響しません。

## リリースする

1. 次のファイルのバージョンをそろえます：`manifest.json`、`manifest-beta.json`、`package.json`
2. `minAppVersion` を変えたときは、`versions.json` に追加します。
3. `CHANGELOG.md` に `## <version>` の見出しで変更点を書きます。この内容がリリースノートになります。
4. `main` に反映します。

`manifest.json` のバージョンがまだリリースされていなければ、GitHub Actionsが検査とビルドを行い、タグを作成し、`main.js`、`manifest.json`、`styles.css` を付けてリリースを公開します。タグを手動でpushする必要はありません。バージョンを変えずに `main` に反映した場合は、何も公開しません。

BRATはこのリリースを見て、インストールと更新を行います。**バージョンを上げないと、BRATの利用者に変更は届きません。** タグに `v` は付けません。

### ベータ版を公開する

`manifest-beta.json` のバージョンだけを `1.1.0-beta.1` のように変え、`CHANGELOG.md` に同じ見出しを書いてから、同じ名前のタグをpushします。プレリリースとして公開されます。タグと `manifest-beta.json` のバージョンが違う場合は、公開せずに失敗します。

```bash
git tag -a <version> -m <version>
```

```bash
git push origin <version>
```

BRATで「Latest version」を選んでいる利用者には、ベータ版も届きます。

### `release` スクリプト

オリジナル版の `release` スクリプトも使えます。バージョンの更新からタグのpushまでを一度に行うので、先に `CHANGELOG.md` をコミットしてください。
