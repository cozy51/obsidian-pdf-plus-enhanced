# 開発に参加するには

不具合の報告、翻訳の改善、プルリクエストを歓迎します。大きな変更は、先にIssueで相談してください。

- 日本語化と関係のない機能は、[オリジナル版](https://github.com/RyotaUshio/obsidian-pdf-plus)への提案も検討してください。その場合は、オリジナル版のガイドラインに従ってください。
- 上流の更新を取り込みやすくするため、既存のファイルへの変更は最小限にしてください。ファイルの構成は[docs/UPSTREAM.md](../docs/UPSTREAM.md)にあります。
- 翻訳は `src/i18n/locales/ja.ts` にあります。変更したら `pnpm i18n:check` を実行してください。

`pnpm install` で依存パッケージを入れ、`pnpm dev` または `pnpm build` で `main.js` を作ります。`main.js` もリポジトリに含めているので、`src/` を変更したら `pnpm build` を実行し、一緒にコミットしてください（`pnpm dev` で作ったものは開発用なので、コミットしないでください）。
