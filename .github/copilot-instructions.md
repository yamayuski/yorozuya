# Yorozuya

万屋は、 HTML の <input> タグから API, そして DB のカラム定義に至るまでのすべてのスキーマを一律で定義し、
不安全な型(`unknown` や `string`)をなくすことで安全性を高め、ユーザーがドメインロジックの実装に集中出来る
ようにするためのスキーマ定義・型ジェネレータシステムです。

このシステムはプログラミング言語・ライブラリ・フレームワークを問わず(runtime-agnostic)、任意のジェネレータ
やプラグインを実装することで拡張することが可能です。

## Tech stacks

システムは基本的に TypeScript + deno-runtime で構成されています。

- `deno fmt` で各ファイルのフォーマットを行います
- `deno test` で各ユニットテストを行います

## Coding guidelines

- Always respects #file:../.editorconfig
- Directory or extension-specific setting is in #file:./instructions/ directory

## Project structure

- .devcontainer/: DevContainer features
- .github/: GitHub and Copilot features
- docs/: 開発用ドキュメントとユーザー向けドキュメント
- examples/: システム利用サンプル
- src/: システムのメイン実装ソースコード

## Onboard guidance

...

## References

- [5 tips for writing better custom instructions for Copilot - The GitHub Blog](https://github.blog/ai-and-ml/github-copilot/5-tips-for-writing-better-custom-instructions-for-copilot/)
- [Adding custom instructions for GitHub Copilot - GitHub Docs](https://copilot-instructions.md/)
- [Customize chat to your workflow](https://code.visualstudio.com/docs/copilot/customization/overview#_use-instructionsmd-files)
- [github/awesome-copilot: Community-contributed instructions, prompts, and configurations to help you make the most of GitHub Copilot.](https://github.com/github/awesome-copilot)
