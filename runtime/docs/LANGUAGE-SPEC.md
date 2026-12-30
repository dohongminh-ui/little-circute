# Arduino subset · tokens, syntax trees and semantic checks

Milestone 1 implements the [lexer](../language/lexer.mjs). Milestone 2 adds the [parser](../language/parser.mjs). Milestone 3 adds the [semantic analyzer](../language/analyzer.mjs). The [master plan](MASTER-PLAN.md) defines their scope.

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

## Analyze a complete sketch

```js
import { analyze } from './runtime/language/analyzer.mjs'

const source = `void setup(){}
void loop(){
    int light = analogRead(A0);
    if (ligth > 600) { digitalWrite(9, HIGH); }
}`

const { valid, ast, diagnostics } = analyze(source)
// false, null, and an E_UNDECLARED_IDENTIFIER diagnostic at line 4, column 9
```

The parser accepts both spellings as identifiers. Semantic analysis looks for a declaration in the visible scopes. Here `ligth` is missing and `light` differs by a single transposition. The diagnostic carries the suggested name and highlights only the misspelled token. No source is rewritten.

On success, `valid` is true and `ast` holds the original Program tree. Preserve warnings for display. On failure, the tree is null. Display any preceding warnings and the first blocking error. Lexical and syntax errors keep their original categories. Semantic issues add a suggestions array to the common diagnostic fields.

### Rules for the educational subset

- Write one parameterless void setup and loop. Function signatures are collected before checking bodies, so calls to later helpers work. Variables, includes and named constants are visible in declaration order. Names are case-sensitive. Blocks permit shadowing. Parameters share a scope with the outer function body. For-loop initializer names expire after the loop.
- A non-void helper needs a return value on every provable exit path. Analysis recognizes both branches of an if and guaranteed first iterations with a returning body. It conservatively rejects paths that rely on a later iteration or unknown sensor value. Break and continue require a surrounding loop.
- Scalar arguments allow numeric and boolean conversions. Bitwise operators, shifts, remainder and indexing need integer operands. Serial print and println accept string literals as their first argument. Servo is a named device declared after its include. Servo objects cannot be passed or returned by value.
- Object-like defines bind a constant scalar expression. They do not substitute text. Fixed arrays require a positive compile-time length up to 1,024 by default. Use `analyze(source, { maxArrayLength: 32 })` to override this limit. Lexer and parser budgets are forwarded.
- The [numeric helpers](../language/numeric.mjs) evaluate known expressions using Uno widths and integer division toward zero. Signed values outside their destination range produce an error. Unsigned values wrap. Logical and ternary expressions check names and types in skipped operands without evaluating unreachable arithmetic.
- The [Arduino signatures](../language/arduino.mjs) check argument counts and constant hardware settings. Digital pins are D0–D13. Analog reads accept channels 0–5 or aliases A0–A5. PWM uses D3, D5, D6, D9, D10 and D11 with values 0–255. Servo targets span 0–180 degrees. These are Code Lab restrictions. A valid pin can still be wired incorrectly.

### Diagnostic guide

| Code | What to check |
| --- | --- |
| E_ENTRY_MISSING, E_ENTRY_SIGNATURE | Provide both required functions with the expected signatures. |
| E_UNDECLARED_IDENTIFIER, E_DUPLICATE | Inspect spelling, declaration order and scope. |
| E_TYPE_MISMATCH, E_INTEGER, E_PARAMETER | Check the expected scalar, integer or parameter type. |
| E_NOT_CALLABLE, E_FUNCTION_VALUE, E_ARGUMENT_COUNT, E_MEMBER | Check the function name, method and argument list. |
| E_RETURN, E_MISSING_RETURN, E_LOOP_CONTROL | Review the paths through the current function or loop. |
| E_CONSTANT, E_CONST_INIT, E_TARGET, E_READ_ONLY | Initialize constants and assign only to mutable variables or elements. |
| E_ARRAY_SIZE, E_ARRAY_INIT, E_ARRAY_BOUNDS, E_NOT_ARRAY | Check the length, initializer count and zero-based index. |
| E_LITERAL_RANGE, E_OVERFLOW, E_DIV_ZERO, E_SHIFT | Check operand widths, the divisor and the shift count. |
| E_PIN, E_PIN_MODE, E_OUTPUT_RANGE, E_SERVO_INCLUDE | Check the selected Uno API, pin capability and Servo header. |
| W_ASSIGN_CONDITION | An assignment occurs inside a condition. Check whether comparison with == was intended. |

**Experiment.** Fix the misspelling above, then change `light > 600` to `light = 600`. The analyzer returns a valid tree and a warning. Change it to `light == 600` to remove the warning. Whether that comparison solves the mission remains a gameplay question.

**Deferred to execution.** The analyzer does not read sensors, run functions or prove all variable values. Dynamic indexes, uninitialized local reads, data-dependent arithmetic, live pin settings, memory budgets and circuit faults still need runtime checks.
