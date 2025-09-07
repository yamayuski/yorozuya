# *.yorozu IDL Format

Yorozu IDL partially respects [Protocol Buffer](https://protobuf.dev/) and [OpenAPI](https://www.openapis.org/) definitions.

## File format

- Yorozu IDL file MUST have `.yorozu` extension.
- File encoding MUST be `UTF-8` with no BOM.
- Line endings MUST be `LF(\n)` only.
- `ItemName` SHOULD be `PascalCase`.

## IDL Version

The file MUST starts with `version "\d+\.\d+\.\d+";`

The version respects [Semantiv Versioning 2.0.0](https://semver.org/).

## Import another file

The another file can be imported using `use "path/to/file.yorozu";`.

## Item definition

Each items MUST be shown as...

```yorozu
@decorator0()
@decorator1()
...
itemtype ItemName {
    prop0 arg0 ?arg1...
    prop1 arg0 ?arg1...
}
```

### itemtype

#### `primitive`

`primitive` itemtype is for the primitives extends pure-primitive like string, int32.

`primitive` itemtype MUST have `type` property FIRST.

- `boolean`
- `string`
- `int8`
- `int16`
- `int32`
- `int64`
- `uint8`
- `uint16`
- `uint32`
- `uint64`
- `float`
- `double`
- `blob`

#### `enum`

`enum` itemtype is a list for pure-primitives.

```yorozu
enum IssueState {
  OPEN
  CLOSED
}
```

#### `flag`

`flag` itemtype is a list for flags that is bitmask.

```yorozu
flag FilePermission {
  NONE
  READ
  WRITE
  EXECUTE
}
```

Flag definition is `uint32` type and multiplier values. The example above, NONE = 0, READ = 1, WRITE = 2, EXECUTE = 4.

#### `entity`

`entity` itemtype is for the entity having each unique id.

`entity` has multiple primitives or enums as properties.

```yorozu
entity User {
  id Uuid
  name UserName
  password UserPassword
}
```

You MUST NOT use pure-primitive as entity properties. You will specify User-defined primitive.

#### `vo`

`vo` itemtype is a ValueObject for mixing multiple primitives into one definition.

You can use `@mixin(SomeMixinDef)` decorator to add primitives.

#### `api`

`api` itemtype is a definition of one API request and response set.

```yorozu
api RegisterUser {
  method "post"
  path "/api/auth/register"
  request RegisterUserRequest
  response RegisterUserResponse
}
```

### Properties

#### `description` in `any`

#### `hint` in `any`

#### `type` in `primitive`

#### `semantic` in `primitive`

#### `privacy` in `primitive`

#### `method` in `api`

#### `path` in `api`

#### `with` in `api`

#### `request` in `api`

#### `response` in `api`

### Decorators

#### `@mixin()`
