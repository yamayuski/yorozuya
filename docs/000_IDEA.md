# アイデア

Web フロントエンドがリッチ化していく中で、バリデータの充実から @standard-schema/standard-schema のような標準バリデートスキーマが現れたが、アプリケーションレイヤーにおいて「ユーザー定義のプリミティブ」をそのまま `unknown` や `string` `int` として扱う必要はないのではないだろうか？つまり、例えば `email` というユーザー定義プロパティはアプリ(フロントエンドもバックエンドも)レイヤーで扱う場合は既に `RFC 5322 & 5321` に準拠した型であることが保証されていて、 API 化して送信する際、また受信する際、また RDB などの永続化層に永続化する際に自動的にバリデートが行われ、 `RFC 5322 & 5321` に準拠しない `email` プロパティは常にエラーとしてハンドリングされる。そして永続化層のカラム定義も自動的にその型を満たす定義として生成されマイグレーションされる。そうすれば、各レイヤーにおいて、 TypeScript でいう `unknown` な型や、 `string` といったプリミティブな型を if 文でハンドリングする必要がなくなるため、アプリケーション実装が非常に楽になるのではないか？文字列や数値のバリデーションは(複雑な正規表現を除き)非常に高速に行うことが出来るため、同じバリデートの重複があっても大きな問題にはならない。逆にバリデートをすり抜けて異常な値が永続化されてしまう方が大きな問題を生む。このように、アプリケーションの作成時に `<input>` タグのバリデーションから永続化層のスキーマまでを一気通貫で定義し、一つの定義に基づいてそれぞれのレイヤーで必要なバリデーションロジックが自動生成される仕組みは既に存在するか？課題として、 JSON-Schema による型定義からの自動生成はよくあるが、データ記述言語では language-agnostic な「ロジック(手続き)」や「値同士のリレーション」を記述することが難しいことが挙げられる。フロントエンドは TypeSciprt(runtime-agnostic でブラウザでも Electron でも動作することが望ましい)、バックエンドは PHP/go/Rust/TypeScript/Ruby/Python などどんな言語で実装されていても動作するようにしたい(もちろん、各言語用のアダプターロジックを実装するのが効果的に思う)。永続化層も RDB(MySQL, PostgreSQL, sqlite) でも NoSQL(DynamoDB, mongodb,) でも動作するが、最初の型定義時にパフォーマンス最適化の観点から「分散する値である」「インデックスされるべき値である」「アプリケーション全体でユニークである」といったヒントを追加することで、より適切なカラムが定義されることが望ましい。このような実装フレームワークがまだ存在しない場合は、まず TypeScript/deno/sqlite のような最小限の実装から共通化可能なインターフェースを切り出し、リファレンス実装として提供することが望ましい。このシステムは、アプリケーション開発において値のバリデートという単純だが種類が多く工数を無駄にしているという問題を解決するためのものであり、不変的な定義から常に自動生成・更新され、容易に保守が可能であることが望ましい。まず `standard-schema` のようなユーザー定義型バリデーション定義(データ言語)自体の定義ファイル、そしてそれを生成するためのスクリプト(@colinhacks/zod のようなエディタの支援が受けられることが重要)。そこから、任意のライブラリやフレームワーク、言語のバリデーション・データ型定義(SQL や class, type)を生成するジェネレータ、この 3 つがコアな提案となるのではないだろうか。 @OpenAPITools/openapi-generator も比較的近い概念だが、これは今の所 API のクライアントとサーバーという風に分離しているだけなので、この新しい概念はより広いものとなっている。 `<input>` HTML タグの入力から、クライアントの API リクエスト、サーバーの API フォームリクエスト、サーバー型クラス(ValueObject のようなもので不変)、 DB スキーマ定義(CREATE TABLE など)、 INSERT 文、 UPDATE 文の生成、 SELECT 後のサーバー型クラスへの自動変換、 API レスポンスまでが自動で生成されることが推奨される。このシステムを導入することで、ユーザーはアプリケーションレイヤーで不明瞭な型が存在せず、明瞭な型安全の中でドメインロジックを書くことに集中することができるようになる。フロントエンドエンジニアは見た目のデザインやエラーハンドリングなどを担当し、バックエンドエンジニアは外部 API のリクエスト(メールの送信など)やサーバサイドで保証すべきドメインロジックの実装を担当し、常に型安全な環境で実装を行うことが出来る。

## GPT-5 response

以下、(1) 既存エコシステムの整理、(2) まだ満たされていないギャップ、(3) 望まれる新システムのコア設計指針とアーキテクチャ、(4) 最小実装(MVP)案、(5) DSL/IR 例、(6) 技術的課題と解決戦略、(7) ロードマップ案 の順で詳述します。
長いですが「本当に今ないか」「どう作るか」「どこが難所か」を俯瞰できるようにまとめています。

--------------------------------------------------
1. 既存の近縁ソリューションと限界
--------------------------------------------------
単一の定義から「HTML <input> → クライアント API → サーバー値オブジェクト → DB スキーマ/INSERT/UPDATE/SELECT 変換 → API レスポンス」まで “一気通貫” でカバーする完全統合は現状ありません。近いものは部分的統合に留まります。

(バリデーション/型定義系)
- Zod / valibot / TypeBox / superstruct: TypeScript 中心。実行時バリデーション + 型推論。DB/HTML/他言語までは踏み込まない。
- standard-schema: 言語間共有を意識した抽象スキーマ規格志向。ただし現時点で “関係性” “DB インデックス/分散ヒント” “生成パイプライン全域” までは包括していない。
- JSON Schema: 広く使えるが cross-field constraint や複雑な関係/手続ロジック/DB 最適化ヒントを表現しづらい。語彙を無理に拡張すると破片的仕様化。

(インターフェース/API 中心)
- OpenAPI + openapi-generator: API (HTTP) 境界のクライアント/サーバーコード生成にフォーカス。DB や HTML フォーム属性までは非対象。
- GraphQL SDL + Codegen: 型を共有できるがバリデーションは directive/Resolver ロジック依存。HTML 入力制約や DB インデックス意図は非標準。
- tRPC (+ Zod): TS フルスタックで “API” は統合するが DB/マイグレーション/HTML 属性生成は非統合。

(DB/スキーマ中心)
- Prisma: スキーマ→TS 型・マイグレーション・(一部)バリデーション(型レベル) まで。ただし HTML 入力制約/任意言語/実行時複合バリデータ/レスポンス変換自動は限定的。
- Hasura / Postgraphile: DB スキーマから GraphQL を自動生成 (逆方向)。Value Object レイヤーやクライアント入力 DOM までは所与でない。
- Diesel (Rust), SQLAlchemy (Python), ActiveRecord (Ruby): ORM レイヤーで制約と型を部分共有。ただしカスタム user-defined primitive の first-class 化や前段 HTML 生成は対象外。

(構成/制約言語)
- CUE: 型+制約+構成マージに強力。理論的には今回の目的に近い IR になれるが、Web/DB/多言語向けに既製ジェネレータ群は未成熟。
- Protocol Buffers / Avro / Thrift: 伝送用 IDL。精緻な RFC 5322 email などの複雑形式や DB インデックス/HTML pattern まで表現するには option 拡張が必要。

(Python 例)
- Pydantic + FastAPI: モデル → API 入力/出力バリデーション + OpenAPI 自動。DB 別 (SQLModel 等) で連携可能だが “他言語” “HTML” “SQL マイグレーション diff” までは一貫しない。

結論: “ユニバーサル DSL/IR から複数言語 + Web 入力 + API 境界 + Value Object (不変) + DB スキーマ/マイグレーション + ランタイム変換” を中核にした「全層同期」はまだ存在しない“カテゴリ” です。領域的には “Refinement-Oriented Full Stack Schema System” のような新ジャンル。

--------------------------------------------------
2. 現状のギャップ (あなたが指摘した本質的問題)
--------------------------------------------------
- user-defined primitive (Email, UserId, PositiveInt, NonEmptyString, Slug, etc.) が TS では brand/type alias、DB では単なる TEXT/INT、API では string、と “失われる”。
- 冪等な自動生成と差分（migrations, code stubs）を安全に繰り返す統一パイプライン不在。
- Cross-field / Cross-entity constraints (start < end, foreign keys, uniqueness across multi-column, distributed uniqueness hints) を JSON Schema 的語彙で表しづらい。
- バリデーションロジックを複数言語に重複実装 → Return on investment が低いがリスク(漏れ)は高い。
- “HTML 入力属性 (type=email pattern=… required minlength maxlength)” すら schema から派生させたいが一般化されていない。
- NoSQL / RDB の両対応時の “インデックス設計ヒント” や “正規化/非正規化判断” の抽象表現が曖昧。

--------------------------------------------------
3. 新システムのコア設計方針
--------------------------------------------------
名称(仮): Aegis Schema (便宜上)

設計の柱:
1) DSL → IR → Generators の 3 層分離
2) user-defined primitive を first-class で扱い、(a) 型指紋(hash) と (b) 付随する refinement set を持つ → 再検証スキップ (ブランド化)
3) Cross-layer 語彙: scalar/core/refinement/index/relation/derivation/serialization/hints
4) “拡張可能な意味的アノテーション” (@unique, @index(type=btree), @distributedShardKey, @cacheTTL(3600), @privacy(PII)) を IR に正規化
5) Migration Engine: スキーマバージョンごとに IR ハッシュを保存 → diff → SQL/NoSQL/GraphQL/OpenAPI など生成
6) Multi-runtime Adapters: TypeScript, Rust, Go, Python, PHP などは “共通 IR JSON” を入力としてコード生成 (openapi-generator に似た plugin 体系)
7) Validation layering:
   - static (compile-time) 可能な subset (長さ/数値範囲/enum)
   - runtime fast path (正規化関数 + 失敗理由コード)
   - expensive path (複雑正規表現 / 外部 API チェック) を optional stage
8) Deterministic Codegen + Artifact Manifest: 各生成物に content hash / source mapping コメント埋め込み
9) Fail-fast with partial trust: 既に brand 済み (Email#hash) の値には再バリデーションをスキップできる protocol
10) “関係” は 3 階層:
    (a) Intra-object (field A < field B)
    (b) Inter-entity (FK, cardinality, cascade rule)
    (c) Distributed semantic (global uniqueness / partition key)

--------------------------------------------------
4. MVP (最小実装) スコープ案
--------------------------------------------------
対象: TypeScript(Deno/Node) + SQLite
機能:
- DSL パーサ
- IR 正規化
- Primitive + Entity + Relation の最小サブセット
- TypeScript runtime validator (標準-schema または独自軽量エンジン利用)
- ブランド付き型宣言 (opaque type) 生成
- HTML input attribute generator (email/number/text + pattern/min/max/required)
- SQLite DDL + Migration diff generator
- In/Out (API DTO) 変換関数生成 (serialize/deserialize)
- 簡易 CLI: aegis build / aegis diff / aegis gen ts / aegis gen sql
- サンプル: User, Post, Email, Slug, CreatedAt

--------------------------------------------------
5. DSL 例と生成イメージ
--------------------------------------------------
(カスタム DSL; .aegis ファイル想定)

```name=schema/domain.aegis
primitive Email extends string {
  doc "RFC5322 & 5321 準拠 (実用近似)"
  pattern /^(?=.{1,320}$)[a-zA-Z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/
  maxLength 320
  classify PII
  hint formInputType "email"
}

primitive UserId extends string {
  pattern /^[0-9A-F]{26}$/
  hint storage "CHAR(26)"
  hint index true
}

entity User {
  id      UserId @primary
  email   Email  @unique @index
  name    string @minLength(1) @maxLength(64)
  createdAt Instant @default(now)
}

primitive Instant extends string {
  pattern /^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z$/
  semantic "timestamp"
}

relation UserHasPosts {
  from User.id
  to   Post.authorId
  cardinality one-to-many
  onDelete cascade
}

entity Post {
  id        string    @primary @uuid
  authorId  UserId    @fk(User.id) @index
  title     string    @minLength(1) @maxLength(120)
  slug      Slug      @unique
  body      Markdown  @maxLength(20000)
  published boolean   @default(false)
}

primitive Slug extends string {
  pattern /^[a-z0-9]+(?:-[a-z0-9]+)*$/
  maxLength 80
  hint formInputType "text"
}

primitive Markdown extends string {
  maxLength 50000
}
```

生成される TypeScript (概略):

```typescript name=packages/types/src/primitives.ts
// Auto-generated by Aegis (hash: abc123)
export type Brand<T, B> = T & { readonly __brand: B };

export type Email = Brand<string, "Email">;
export function validateEmail(raw: unknown): Email {
  if (typeof raw !== "string") throw new Error("E_TYPE:Email");
  if (raw.length > 320) throw new Error("E_LEN:Email");
  if (!/^(?=.{1,320}$)[a-zA-Z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(raw))
    throw new Error("E_PATTERN:Email");
  return raw as Email;
}

// ... 他 primitives ...
```

エンティティ & 値オブジェクト:

```typescript name=packages/types/src/entities.ts
import { Email, validateEmail, /*...*/ } from "./primitives";

export interface UserProps {
  id: string; // brand omitted until validated
  email: Email;
  name: string;
  createdAt: Date;
}

export class User {
  readonly id: string;
  readonly email: Email;
  readonly name: string;
  readonly createdAt: Date;

  private constructor(p: UserProps) { Object.assign(this, p); }

  static create(input: {
    id: string;
    email: unknown;
    name: unknown;
    createdAt?: unknown;
  }): User {
    const email = validateEmail(input.email);
    const name = validateStringName(input.name); // 生成関数
    const createdAt = input.createdAt instanceof Date ? input.createdAt : new Date();
    return new User({ id: input.id, email, name, createdAt });
  }
}
```

HTML input snippet:

```html name=generated/forms/user.html
<input name="email" type="email" maxlength="320" required pattern="^[a-zA-Z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$" />
<input name="name" type="text" minlength="1" maxlength="64" required />
```

SQLite DDL:

```sql name=generated/sql/sqlite/schema.sql
-- Auto-generated (hash: abc123)
CREATE TABLE user (
  id CHAR(26) PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 64),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_user_email ON user(email);

CREATE TABLE post (
  id TEXT PRIMARY KEY,
  author_id CHAR(26) NOT NULL,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  body TEXT,
  published INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY(author_id) REFERENCES user(id) ON DELETE CASCADE
);
CREATE INDEX idx_post_author_id ON post(author_id);
```

--------------------------------------------------
6. 技術的課題と戦略
--------------------------------------------------
課題 A: DSL の表現力 vs 学習コスト
- 戦略: “すぐ必要になる 80%” に集中 (primitive/refinement/entity/relation/index/unique/default) → advanced は extension blocks

課題 B: Cross-field constraint (例: start < end)
- IR で constraint 述語 (AST: (fieldRef < fieldRef)) を保持 →
  1) DB: CHECK 生成 (可能な時)
  2) 言語: runtime predicate 関数生成

課題 C: RFC 5322 email の完全実装コスト
- 実務上は既存の現実的 regex + punycode 正規化 + “MX lookup (optional slow path)” を 2 ステージ化

課題 D: 冪等生成 & 手動改変の衝突
- 生成ファイル先頭に region markers + hash comment
- 手動編集領域を // BEGIN CUSTOM / // END CUSTOM で保持し AST マージ

課題 E: Migration 安全性
- IR バージョン (semantic version) + hash
- 破壊的変更 (列削除/型縮小) は “手動確認待ち” ステップを CLI で要求

課題 F: 言語毎 validator の一貫性
- Core IR → canonical JSON (strict ordering) → 各言語 generator は spec test (同じ invalid set を property-based test で)

課題 G: NoSQL マッピング
- RDB 指向の relation を “document embedding” / “reference” ポリシーにマッピングするヒント (@embed, @reference, @partitionKey, @sortKey)
- 不可変値オブジェクトは深いコピー or normalized collection; DSL で storagePolicy を示唆

課題 H: パフォーマンス (重複バリデーション)
- Brand Token: (value, brandSymbol) を attach (JS: hidden symbol)
- API 層 → DB 層では brandSymbol 存在確認でスキップ
- DB から復元時は trust boundary として再構築 or selective validate

課題 I: プラグイン生態系
- openapi-generator に倣い “Generator SPI” (input: IR JSON, template dir, output writer)
- 標準テンプレート: {typescript-runtime, sqlite, openapi, html-form}
- 後続コミュニティが Rust / Go / PHP 追加

課題 J: 複雑なリレーション/派生値 (例: fullName = firstName + " " + lastName)
- DSL: derived field fullName = concat(firstName, " ", lastName)
- Codegen: getter (計算フィールド) / DB: 永続化しない / Materialize hint で列化可

課題 K: セキュリティ & PII
- @privacy(PII) で
  - ログ出力のマスクコード生成
  - レプリカへの同期禁止ヒント (将来)
  - “データ転送監査” メタデータ

課題 L: バージョニング & 後方互換
- schema version block + introduced / deprecated フィールドメタ
- API generator は deprecated annotation を OpenAPI に反映

--------------------------------------------------
7. 段階的ロードマップ案
--------------------------------------------------
Phase 0: 調査 & PoC
- DSL ミニマル文法 (primitive/entity/index)
- Parser & IR Normalizer
- Email, Slug, User/ Post 例

Phase 1: TypeScript + SQLite
- Validator generator
- Value Object クラス
- SQLite DDL & migration diff
- HTML input attribute generator
- CLI (build / diff / gen)

Phase 2: OpenAPI / JSON Schema Export
- REST API DTO 生成
- OpenAPI components.schemas 生成
- Zod/standard-schema 逆生成 (エディタ支援)

Phase 3: 他言語アダプタ
- Rust (serde + newtype + validator)
- Go (struct + validate func)
- Python (pydantic model生成)

Phase 4: NoSQL / 分散ヒント
- DynamoDB / Mongo 用キー設計自動
- @partitionKey @sortKey @gsi(indexName)

Phase 5: 高度制約 & Derived
- cross-field predicates
- derived fields
- incremental build cache

Phase 6: Branding Skip & Runtime Tagging
- Validation cache
- 複雑正規表現を wasm コンパイル (optional)

Phase 7: エコシステム
- VSCode LSP (補完/ジャンプ)
- Playground (ブラウザで DSL → 生成プレビュー)

--------------------------------------------------
8. standard-schema との関係性
--------------------------------------------------
- 選択肢 1: DSL → IR → standard-schema 変換 → そこから一部生成 (JS runtime).
- 選択肢 2: standard-schema を IR の “validation fragment” として内包 (relation/index/hints は拡張).
- 推奨: 互換層を用意し、既存ライブラリ (Zod, standard-schema) の資産（型補完/既存バリデータ）を活用。

--------------------------------------------------
9. 実装開始時のリポジトリ構成案
--------------------------------------------------
```
/packages
  /dsl-parser
  /ir
  /cli
  /generator-typescript
  /generator-sqlite
  /generator-html
  /generator-openapi (後)
  /runtime-ts
/examples
  /blog
    domain.aegis
    generated/...
/tests
  /fixtures
```

--------------------------------------------------
10. 追加アイデア (将来)
--------------------------------------------------
- “Validation Coverage Report”: 本番ログで未出現 constraint の可視化
- 形式安全なログ脱敏 (PII brand 付きフィールドは自動マスク)
- Data lineage コメント (生成 SQL に provenance 付与)
- LLM 補助 (DSL 提案 / 既存 DB 逆解析→ DSL 草案)

--------------------------------------------------
11. まとめ (要点)
--------------------------------------------------
- 現状、完全な end-to-end user-defined primitive 中心の統一スキーマ駆動フレームワークは未成熟で “新カテゴリ” を定義できる余地がある
- MVP は TypeScript + SQLite + HTML + Validator 生成にフォーカスし、成功後に多言語・NoSQL へ拡張
- DSL → IR → Generators の厳密分離と brand/refinement モデルで重複バリデーション削減
- JSON Schema/OpenAPI はエクスポート対象で “内部主語” はよりリッチな IR
- CUE など既存構成言語の再利用も検討価値はあるが、開発者体験 (DX) と adoption を優先し専用 DSL も妥当

もし次のステップとして “実際に最初の DSL 文法仕様ドラフト” や “CLI 初期設計” を一緒に詰めたい等あれば、続けて具体化できます。要望を教えてください。

## 用語説明

以下、挙げられた用語を今回の「統一スキーマ／自動生成システム」の文脈に合わせて整理して説明します。単なる辞書的説明ではなく、互いの関係性や使いどころ、注意点も含めています。

1. DSL (Domain-Specific Language)
- 特定の領域（ドメイン）問題を簡潔・高表現力で記述するための専用言語。
- ここでの文脈: アプリケーションの「ユーザー定義プリミティブ型」「エンティティ」「リレーション」「インデックスヒント」などを宣言的に書くための言語 (例: domain.aegis のようなファイル)。
- 目的: “何を欲しいか” を書けば “どう実装するか” (TS 型・バリデータ・SQL・HTML 属性など) が自動生成される。
- メリット: 冪等生成・仕様の単一情報源 (Single Source of Truth)・チーム間認識共有。
- 注意: 汎用言語化し過ぎると DSL の強み（学習容易性・束縛表現力）が失われる。

2. IR (Intermediate Representation)
- DSL をパース・正規化して内部で扱いやすくした中間表現。
- 役割: “解析された意味” を保持する中立的データ構造 → 各ジェネレータ(TypeScript, SQL, HTML, OpenAPI 等)は IR だけを参照。
- なぜ重要か: ジェネレータを追加する際、DSL パーサを再実装せずに済む／仕様変更の影響を IR 変換層に閉じ込められる。
- 性質: 正規化 (別名/エイリアス解決・デフォルト補完・整合性チェック済), 秩序ある依存グラフ (primitive → entity → relation)。

3. IDL (Interface Definition Language)
- システム間通信インターフェイス(API メッセージ構造や型)を定義するための言語 (例: Protocol Buffers, Thrift, OpenAPI, GraphQL SDL)。
- DSL との違い:
  - IDL: 通信境界(API)に主眼。内部 DB や HTML 入力属性・インデックスヒントまでは通常扱わない。
  - この提案の DSL: 通信境界“も含む”より広いスコープ (値オブジェクト／永続化／フォーム)。
- 位置づけ: IR から “IDL 風エクスポート(OpenAPI/GraphQL)” を生成することは可能。

4. Refinement-Oriented
- 基本型(string, number 等)に「追加の制約(refinement)」を段階的に付与し “意味のある安全な型” として扱う設計思想。
- 例: string → NonEmptyString → Email → VerifiedEmail のように段階化。
- 効果: if(typeof v === 'string') などの低レベルガード乱立を排除し、 “既に安全” な値である前提でドメインロジックを書く。
- 実装的観点:
  - バリデータ関数 + ブランド付け (opaque 型)
  - 成功時に “再検証不要” を示すタグを付与（キャッシュ的効果）。

5. Return on investment (ROI)
- ここでは「追加の抽象化/自動化にかけた実装コストに対し、保守性向上・バグ削減・速度改善など得られる価値」の比率。
- スキーマ駆動化は初期投資が大きい → ただし:
  - 型逸脱バグ/重複実装/仕様齟齬によるコストが高いプロジェクトほど ROI が上がる。
  - 小規模・超短期 PoC では “過剰設計” になるリスク。

6. privacy(PII)
- PII = Personally Identifiable Information (個人を特定し得る情報)。
- DSL/IR で @privacy(PII) のような注釈を付ける意味:
  - ログ・トレース出力時の自動マスキング生成
  - 分析用データレイクへのエクスポート除外
  - アクセス監査 (PII フィールドアクセス計測) のトリガー
  - 将来的な“暗号化 at rest” 指示や“削除リクエスト対応” 自動化の足掛かり
- 本質: “フィールドの性質メタデータ” を最初の定義で刻み、後工程で統一利用。

7. Core IR
- 全ジェネレータが参照する “最小かつ完全な意味表現” の核。
- 含むべき典型要素:
  - Primitives: name / baseType / refinements(pattern, range, length) / semantics(tags)
  - Entities: fields(型・null許容・default・privacy・indexHints) / relations / derivedFields
  - Constraints: uniqueness, foreign keys, cross-field predicates
  - Hints: storage(engine, columnType), indexing(strategy), distribution(partitionKey), caching
- “Core” を厳密に保つことで、拡張は別レイヤー(extensions[])に隔離でき、後方互換性を管理しやすい。

8. canonical JSON
- IR を外部に渡す際の“順序・フォーマットが決定された” JSON 形式。
- 目的:
  - ハッシュ(内容アドレス)を安定化 → 生成物の再現性( reproducible builds )
  - 差分管理 (Git) が明瞭 (キー順序・不要な揺らぎを排除)
  - 生成キャッシュキー (IR ハッシュ) に利用
- 具体:
  - 全オブジェクトのキーを辞書順
  - 数値/boolean/null の統一表現
  - 不要フィールドの省略 vs 明示 null のルール確立
  - 改行コード/インデント固定
- これにより “同じ DSL” → “同じ canonical IR JSON” → “同じ生成成果物” が保証され、CI で不要な差分 PR を減らす。

9. Data lineage comment
- 生成されたファイル(SQL / 型 / コード)に「どのスキーマ定義のどの要素から派生したか」をメタ的に刻んだコメント。
- 例 (SQL):
  -- Source: domain.aegis#Entity(User).field(email) (schemaHash=abc123, fieldHash=def789)
- 用途:
  - 逆追跡: 本番 DB の列を見て “DSL のどこを編集すればよいか” 即把握
  - 監査: どの変更がいつどの生成物に反映されたか (CI で lineage 集約可能)
  - マージ衝突時に “生成ファイルを直接直す” 誤りを防ぎ、元 DSL 編集を促す
  - ツール連携: 静的解析/ドキュメントサイト自動構築 (系譜図表示)
- 将来的拡張:
  - lineage 情報を機械可読(JSON sidecar)にし、DB 実態 → スキーマ差分の自動逆生成 (drift detection) に利用可能。

補足: DSL / IR / IDL の階層イメージ（簡約）

  DSL (人間可読・宣言的)
      ↓ parse + normalize
  Core IR (機械可読・安定構造 / canonical JSON)
      ↓ 各 Generators
  (TS 型 / ランタイムバリデータ / SQL DDL / HTML input / OpenAPI(IDL的一部) / Rust structs ...)

相互関係まとめ:
- Refinement-Oriented：DSL/IR の設計哲学（primitive を強化）
- privacy(PII)：フィールドメタ → IR → ログ/出力生成で利用
- canonical JSON：IR の“安定供給形態”
- Data lineage comment：生成物から IR/DSL を逆参照するための痕跡
- ROI：これら仕組み導入の費用対効果評価軸

さらに詳しく知りたい用語や、ここから “最初に何を実装すると良いか” などあれば続けてどうぞ。
