# Arduino subset · tokens and syntax trees

Milestone 1 implements the [lexer](../language/lexer.mjs). Milestone 2 adds the [parser](../language/parser.mjs). Directive resolution, type checks and execution follow in later milestones. The [master plan](MASTER-PLAN.md) defines their scope.

## Read a rule

Run this example as a JavaScript module from the repository root.

```js
import { tokenize } from './runtime/language/lexer.mjs'

const { tokens, diagnostics } = tokenize('int light = 854;')
console.table(diagnostics.length ? diagnostics : tokens)
```

| Type | Value | Start | End | Line | Column |
| --- | --- | ---: | ---: | ---: | ---: |
| KEYWORD | int | 0 | 3 | 1 | 1 |
| IDENTIFIER | light | 4 | 9 | 1 | 5 |
| OPERATOR | = | 10 | 11 | 1 | 11 |
| NUMBER | 854 | 12 | 15 | 1 | 13 |
| PUNCTUATION | ; | 15 | 16 | 1 | 16 |
| EOF | empty string | 16 | 16 | 1 | 17 |

Each value preserves the original text. Use `source.slice(token.start, token.end)` to highlight a token. The offsets count UTF-16 code units, as JavaScript strings do. The end is exclusive. Lines and columns start at one. Tabs count as one column and CRLF counts as one line break. Lone CR and LF are supported. Whitespace and comments produce no tokens.

## Accepted spellings

| Kind | Rule |
| --- | --- |
| Keywords | bool, byte, char, int, signed, unsigned, long, float, void, const, static, true, false, if, else, for, while, do, break, continue, return |
| Names | ASCII letter or underscore followed by ASCII letters, underscores or digits. Case-sensitive. Arduino names such as A0, HIGH, Servo and Serial are identifiers. |
| Integers | Decimal, octal with leading zero, hexadecimal with 0x, binary with 0b. Optional unsigned and long suffixes U, L, UL or LU, case insensitive. |
| Floating point | Decimal point or exponent, optional exponent sign and optional F suffix. Examples include .5, 3., 1.25f and 2e-3. |
| Literals | Double-quoted strings and single-quoted characters. Preserve quotes and escapes. One ordinary UTF-16 unit or one supported escape per character literal. The type checker will enforce the Uno byte range. |
| Operators | Longest supported match. Includes arithmetic, assignment, comparison, logical, bitwise, shift, increment, decrement and ternary operators. A leading minus is a separate token. |
| Punctuation | Parentheses, braces, brackets, comma, semicolon, dot and #. Include names and constant definitions remain tokens with source locations. |
| Comments | // through the end of a line, or /* through the next */. Markers inside quoted literals are ordinary text. |

Supported escapes are backslash, either quote, question mark, and the single-letter forms n, r, t, 0, a, b, f and v after a backslash. Raw multiline strings, numeric escape sequences beyond zero and line continuations are outside the subset.

## Diagnostics and limits

Stop at the first lexical error. Return the valid prefix and an EOF marker at the cursor. Use the diagnostic span to identify the error, including when it occurs inside a string. Never execute a partial token stream. A clean scan alone does not establish valid syntax.

| Code | Meaning |
| --- | --- |
| E_SOURCE | Source must be text |
| E_SOURCE_LIMIT | Source exceeds its UTF-8 byte budget |
| E_TOKEN_LIMIT | Too many non-EOF tokens |
| E_NUMBER | Invalid digits, decimal point, exponent or suffix |
| E_QUOTE | Missing closing quote on this line |
| E_ESCAPE | Unsupported escape |
| E_CHAR_LENGTH | Empty or multi-character literal |
| E_COMMENT | Missing closing block-comment delimiter |
| E_CHARACTER | Character outside the supported vocabulary |

Each issue carries code, message, severity, category and the same source coordinates as tokens. Source-level errors point to the start of the document. By default the scanner allows 65,536 UTF-8 bytes and 20,000 tokens plus EOF. Pass `{ maxSourceBytes, maxTokens }` as the optional second argument to override either budget. Invalid host limits throw RangeError. Invalid sketch text returns a diagnostic.

**Experiment.** Replace the assignment in the example with `==`. It becomes one two-character operator. Try `= =` and observe two separate operators instead. Neither sequence initializes a variable.

## Parse a sketch

Call `parse(source, options)` from `runtime/language/parser.mjs`. It invokes the lexer once. Success returns a Program in `ast` and an empty `diagnostics` array. Failure returns a null tree and the first lexical or syntax issue. Every node uses the same offsets and line conventions as tokens. Spans include punctuation consumed by that node.

For `int light = analogRead(A0);`, the syntax tree describes a variable whose initial value comes from a call.

```text
Program
└── body[0]  VariableDeclaration  int light
    └── init  CallExpression
        ├── callee  Identifier  analogRead
        └── arguments[0]  Identifier  A0
```

### Node reference

| Nodes | Fields and meaning |
| --- | --- |
| Program, BlockStatement | body is an ordered list of declarations or statements. |
| VariableDeclaration | name, dataType, qualifiers, optional size and init. Arrays can use an ArrayInitializer with elements. |
| FunctionDeclaration, Parameter | Both retain name, dataType and qualifiers. Functions also carry params and a BlockStatement body. |
| IncludeDirective, DefineDirective | library for Servo.h, or name and value expression for a constant. Directives occupy a single line at file scope. No expansion occurs here. |
| IfStatement | test, consequent and optional alternate. An else belongs to the nearest unmatched if. |
| ForStatement | init, test, update and body. Omitted clauses are null. |
| WhileStatement, DoWhileStatement | test and body. The node type preserves which runs first. |
| ReturnStatement, ExpressionStatement | Optional argument for return and expression for a standalone expression. BreakStatement, ContinueStatement and EmptyStatement have no operands. |
| Identifier, Literal | name for identifiers. Literals retain kind and raw spelling until semantic analysis. |
| CallExpression, MemberExpression, IndexExpression | callee and arguments, object and property, or object and index. |
| UnaryExpression, UpdateExpression, GroupExpression | operator and argument, with prefix on updates. Groups preserve the inner expression and its parentheses. |
| BinaryExpression, AssignmentExpression | operator, left and right. Binary expressions associate left. Assignments associate right. |
| ConditionalExpression | test, consequent and alternate. Nested ternaries associate right. |

### Precedence and limits

The parser uses recursive descent for declarations and statements. For binary expressions it reads the right operand at a higher minimum precedence, leaving equal-strength operators for the outer loop. Thus `8 - 2 - 3 * 4` groups as `(8 - 2) - (3 * 4)`. Try changing it to `8 - (2 - 3) * 4` and inspecting the GroupExpression.

The subset accepts one named variable per declaration, fixed-size one-dimensional array syntax, typed function definitions, blocks and control flow. Use an explicit array size and a function body. Pointers, references, function-like macros and headers other than Servo.h produce diagnostics. Assignment targets, type compatibility, constant array sizes, valid jump contexts and required setup/loop definitions belong to semantic analysis.

Pass lexer limits through the same options object. The parser counts up to `maxNodes` (default 20,000 including Program). `maxDepth` defaults to 128 and accepts integers from 1 through 128. The guard covers both active descent and the resulting tree height including Program. Long operator chains can exceed tree depth without deeply nested parentheses.

| Syntax code | What to check |
| --- | --- |
| E_EXPECTED, E_NAME, E_TYPE, E_EXPRESSION | Check the indicated delimiter, name, type or operand. A missing item at EOF has a zero-width span. |
| E_QUALIFIER, E_INDIRECTION, E_ARRAY_DIMENSION | Check repeated modifiers, pointer or reference declarations and extra array dimensions. |
| E_DIRECTIVE, E_INCLUDE, E_MACRO | Keep directives on separate lines and use a supported header or object-like constant. |
| E_NODE_LIMIT, E_DEPTH_LIMIT | Reduce the sketch size or split long expressions and nested statements. |
