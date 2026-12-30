# Arduino subset · lexical contract

Milestone 1 implements the [lexer](../language/lexer.mjs). Parsing, preprocessing, type checks and execution follow in later milestones. The [master plan](MASTER-PLAN.md) defines their scope.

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

**Experiment.** Replace the assignment in the example with `==`. It becomes one two-character operator. Try `= =` and observe two separate operators instead. The parser will decide which sequence is legal in a declaration.
