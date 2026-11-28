import type * as Monaco from "monaco-editor";

export default (monaco: typeof Monaco) => {
  const LANG_ID = "typst";

  // Identifier syntax: Typst allows Unicode letters, digits, `-` and `_`.
  // Must start with a letter or `_`.
  const IDENT_SOURCE = "[A-Za-z_\\u00a1-\\uffff][\\w\\u00a1-\\uffff-]*";
  const IDENT_RE = new RegExp("^" + IDENT_SOURCE + "$");

  // ────────────────────────────────────────────────────────────────────
  //  1. REGISTER LANGUAGE
  // ────────────────────────────────────────────────────────────────────
  monaco.languages.register({
    id: LANG_ID,
    extensions: [".typ", ".typc"],
    aliases: ["Typst", "typst"],
    mimetypes: ["text/x-typst"],
  });

  // ────────────────────────────────────────────────────────────────────
  //  2. MONARCH TOKENIZER (SYNTAX HIGHLIGHTING)
  // ────────────────────────────────────────────────────────────────────
  //
  // Typst has three modes: markup (default), code (after `#`) and math
  // (inside `$..$`). The tokenizer models the mode switches with the Monarch
  // state stack:
  //
  //   markup `#`  --push-->  code        (dispatches to statement / value)
  //   markup `$`  --push-->  math        (closes on `$`)
  //   code  `(``[``{` --push--> parens / content / codeBlock
  //
  // Value forms entered right after `#` use `switchTo` so a single `@pop`
  // returns to the surrounding markup; nested brackets use `@push` so their
  // closer returns to the expression they were opened in.
  const keywords = [
    "let",
    "set",
    "show",
    "import",
    "include",
    "if",
    "else",
    "for",
    "while",
    "in",
    "break",
    "continue",
    "return",
    "context",
    "as",
    "not",
    "and",
    "or",
  ];
  const constants = ["none", "auto", "true", "false", "self"];

  // Shared expressions inside parens / code blocks / statements.
  const expressionRules: any[] = [
    [/\/\/.*$/, "comment"],
    [/\/\*/, "comment", "@blockComment"],
    [/```/, "string", "@rawBlock"],
    [/`/, "string", "@rawInline"],
    [/"/, "string", "@string"],
    [/\$/, "keyword", "@math"],
    [/\(/, "delimiter.parenthesis", "@parens"],
    [/\[/, "delimiter.square", "@content"],
    [/\{/, "delimiter.curly", "@codeBlock"],
    [
      new RegExp("\\b(?:" + constants.join("|") + ")\\b"),
      "keyword.constant",
    ],
    [
      new RegExp("\\b(?:" + keywords.join("|") + ")\\b"),
      "keyword",
    ],
    [/@ident/, "identifier"],
    [/@number/, "number"],
    [/@operators/, "operator"],
    [/[;,:]/, "delimiter"],
    [/\s+/, "white"],
  ];

  monaco.languages.setMonarchTokensProvider(LANG_ID, {
    defaultToken: "",
    unicode: true,

    keywords,
    constants,

    ident: new RegExp(IDENT_SOURCE),
    // Math identifiers are letters/digits only: `_` and `^` are attachment
    // operators and `-` is subtraction there.
    mathIdent: /[A-Za-z][A-Za-z0-9]*/,
    number:
      /(?:0x[0-9a-fA-F_]+)|(?:\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?(?:pt|mm|cm|in|em|fr|deg|rad|%)?)/,
    operators: /[+\-*\/=<>!&|~^%]+/,
    escapes:
      /\\(?:u\{[0-9a-fA-F]+\}|[\\\/#$*_`\[\]{}@~<>'"()])/,

    brackets: [
      { open: "{", close: "}", token: "delimiter.curly" },
      { open: "[", close: "]", token: "delimiter.square" },
      { open: "(", close: ")", token: "delimiter.parenthesis" },
    ],

    tokenizer: {
      // ── Markup mode (default) ───────────────────────────────────────
      root: [
        // Comments
        [/\/\/.*$/, "comment"],
        [/\/\*/, "comment", "@blockComment"],
        // Raw text
        [/```/, "string", "@rawBlock"],
        [/`/, "string", "@rawInline"],
        // Math
        [/\$/, "keyword", "@math"],
        // Code expression
        [/#/, "keyword", "@code"],

        // Headings: `= Heading` (up to six levels)
        [/^(\s*)(=+)(\s)/, ["white", "keyword", "white"]],
        // Bullet / numbered list markers
        [/^(\s*)([-+])(\s)/, ["white", "keyword", "white"]],
        // Term list: `/ Term: description`
        [/^(\s*)(\/)(\s+)([^:\n]+)(:)/, ["white", "keyword", "white", "variable", "delimiter"]],
        // Strong / emphasis spans (single line, avoids bleeding)
        [/\*(?=\S)[^*\n]*?\S\*/, "strong"],
        [/(?<![\w])_(?=\S)[^_\n]*?\S_(?![\w])/, "emphasis"],
        // Labels `<intro>` and references `@intro`. Reference and label names
        // may contain `.`, `:`, `-`; a trailing punctuation mark is not part of
        // them, so they must end on a word character.
        [/<[\w.:-]+>/, "type"],
        [/@[\w-]+(?:[.:][\w-]+)*/, "variable"],
        // URLs
        [/\bhttps?:\/\/[^\s)>\]}]+/, "string.link"],
        // Escapes
        [/@escapes/, "string.escape"],
        // Symbol shorthands: `~` (non-breaking space), `--`/`---` (dashes),
        // `...` (ellipsis).
        [/(?:-{2,3}|\.{3}|~)/, "keyword"],
      ],

      // ── Code mode (after `#`) ──────────────────────────────────────
      //
      // The state is pushed by `root` and must return there at the end of the
      // expression. A zero-width `^` rule pops it at the start of the next
      // line (the `$` end-of-line anchor never fires because tokenizing stops
      // once the line is consumed).
      code: [
        [/^/, "", "@pop"],
        [/\/\/.*$/, "comment"],
        [/\/\*/, "comment", "@blockComment"],
        [/\s+/, "white"],
        [
          new RegExp("\\b(?:" + keywords.join("|") + ")\\b"),
          { token: "keyword", switchTo: "@statement" },
        ],
        [
          new RegExp("\\b(?:" + constants.join("|") + ")\\b"),
          { token: "keyword.constant", switchTo: "@afterIdent" },
        ],
        [/\(/, { token: "delimiter.parenthesis", switchTo: "@parens" }],
        [/\[/, { token: "delimiter.square", switchTo: "@content" }],
        [/\{/, { token: "delimiter.curly", switchTo: "@codeBlock" }],
        [/@ident/, { token: "identifier", switchTo: "@afterIdent" }],
        [/@number/, { token: "number", switchTo: "@afterIdent" }],
        [/"(?:[^"\\]|\\.)*"/, { token: "string", switchTo: "@afterIdent" }],
        [/`/, "string", "@rawInline"],
        [/\$/, "keyword", "@math"],
        [/[^\s]/, { token: "", next: "@pop", goBack: 1 }],
      ],

      // Code value: an identifier, possibly continued with fields/calls.
      afterIdent: [
        [/^/, "", "@pop"],
        [/\./, "delimiter"],
        [/@ident/, "identifier"],
        [/\(/, "delimiter.parenthesis", "@parens"],
        [/\[/, "delimiter.square", "@content"],
        [/\s+/, { token: "white", next: "@pop" }],
        [/[^\s]/, { token: "", next: "@pop", goBack: 1 }],
      ],

      // A statement (`#let`, `#set`, `#show`, `#if`, ...) runs to the end of
      // the line unless it opens a bracket that spans further lines. It pops
      // back to markup at the start of the next line.
      statement: [
        [/^/, "", "@pop"],
        ...expressionRules,
      ],

      // Parenthesized argument list / group.
      parens: [
        [/\)/, "delimiter.parenthesis", "@pop"],
        ...expressionRules,
      ],

      // Code block `{ ... }`.
      codeBlock: [
        [/\}/, "delimiter.curly", "@pop"],
        ...expressionRules,
      ],

      // Markup content block `[ ... ]` (re-enters markup mode).
      content: [
        [/\]/, "delimiter.square", "@pop"],
        [/\/\/.*$/, "comment"],
        [/\/\*/, "comment", "@blockComment"],
        [/```/, "string", "@rawBlock"],
        [/`/, "string", "@rawInline"],
        [/\$/, "keyword", "@math"],
        [/#/, "keyword", "@code"],
        [/^(\s*)(=+)(\s)/, ["white", "keyword", "white"]],
        [/^(\s*)([-+])(\s)/, ["white", "keyword", "white"]],
        [/\*(?=\S)[^*\n]*?\S\*/, "strong"],
        [/(?<![\w])_(?=\S)[^_\n]*?\S_(?![\w])/, "emphasis"],
        [/<[\w.:-]+>/, "type"],
        [/@[\w-]+(?:[.:][\w-]+)*/, "variable"],
        [/\bhttps?:\/\/[^\s)>\]}]+/, "string.link"],
        [/@escapes/, "string.escape"],
      ],

      // ── Math mode (`$ ... $`) ─────────────────────────────────────
      math: [
        [/\$/, "keyword", "@pop"],
        [/\/\/.*$/, "comment"],
        [/\/\*/, "comment", "@blockComment"],
        [/"/, "string", "@string"],
        [/#/, "keyword", "@code"],
        [/\./, "delimiter"],
        [/@mathIdent/, "identifier"],
        [/@number/, "number"],
        [/[+\-*\/=<>!&|~^_%']+/, "operator"],
        [/[(){}\[\]]/, "delimiter.bracket"],
        [/[&\\]/, "operator"],
        [/[,;:]/, "delimiter"],
        [/\s+/, "white"],
      ],

      // ── Shared leaf states ────────────────────────────────────────
      string: [
        [/@escapes/, "string.escape"],
        [/\\./, "string.escape.invalid"],
        [/[^\\"]+/, "string"],
        [/"/, "string", "@pop"],
      ],

      rawInline: [
        [/`/, "string", "@pop"],
        [/[^`]+/, "string"],
      ],

      rawBlock: [
        [/```/, "string", "@pop"],
        [/[^`]+/, "string"],
        [/`/, "string"],
      ],

      blockComment: [
        [/\/\*/, "comment", "@push"],
        [/\*\//, "comment", "@pop"],
        [/./, "comment"],
      ],
    },
  });

  // ────────────────────────────────────────────────────────────────────
  //  3. LANGUAGE CONFIGURATION
  // ────────────────────────────────────────────────────────────────────
  monaco.languages.setLanguageConfiguration(LANG_ID, {
    comments: {
      lineComment: "//",
      blockComment: ["/*", "*/"],
    },
    brackets: [
      ["{", "}"],
      ["[", "]"],
      ["(", ")"],
    ],
    autoClosingPairs: [
      { open: "{", close: "}" },
      { open: "[", close: "]" },
      { open: "(", close: ")" },
      { open: "$", close: "$" },
      { open: '"', close: '"', notIn: ["string", "comment"] },
    ],
    surroundingPairs: [
      { open: "{", close: "}" },
      { open: "[", close: "]" },
      { open: "(", close: ")" },
      { open: '"', close: '"' },
      { open: "`", close: "`" },
      { open: "$", close: "$" },
    ],
    wordPattern: new RegExp(
      "(?:-?\\d+(?:\\.\\d+)?)|(?:[A-Za-z_\\u00a1-\\uffff][A-Za-z0-9_\\u00a1-\\uffff-]*)",
      "g",
    ),
    indentationRules: {
      increaseIndentPattern:
        /(?:=+\s|\bcontains\b|\bwhere\b|[\[{(]\s*$|\b(?:let|if|for|while|show|set)\b[^\n]*=\s*$)/,
      decreaseIndentPattern: /^\s*[\]})]/,
    },
    onEnterRules: [
      {
        beforeText: /[\[{(]\s*$/,
        action: { indentAction: monaco.languages.IndentAction.Indent },
      },
      {
        beforeText: /^\s*[\]})].*$/,
        action: { indentAction: monaco.languages.IndentAction.Outdent },
      },
    ],
    folding: {
      markers: {
        start: /^\s*\/\/\s*region\b/,
        end: /^\s*\/\/\s*endregion\b/,
      },
    },
  });

  // ────────────────────────────────────────────────────────────────────
  //  4. DOCUMENTATION KNOWLEDGE BASE
  // ────────────────────────────────────────────────────────────────────
  const docs: Record<string, { detail: string; doc: string }> = {
    // ── Keywords ──────────────────────────────────────────────────
    let: {
      detail: "(keyword) Binding",
      doc: "Binds a name to a value, or defines a function.\n\n```typ\n#let x = 1\n#let double(n) = 2 * n\n```",
    },
    set: {
      detail: "(keyword) Set rule",
      doc: "Sets style properties for an element.\n\n```typ\n#set text(size: 12pt, fill: blue)\n```",
    },
    show: {
      detail: "(keyword) Show rule",
      doc: "Transforms or replaces elements of a kind.\n\n```typ\n#show heading: it => [*#it.body*]\n```",
    },
    import: {
      detail: "(keyword) Import module",
      doc: 'Imports a module or selected items.\n\n```typ\n#import "utils.typ"\n#import "utils.typ": add, sub\n```',
    },
    include: {
      detail: "(keyword) Include file",
      doc: 'Includes another file as content.\n\n```typ\n#include "chapter.typ"\n```',
    },
    if: {
      detail: "(keyword) Conditional",
      doc: "Conditional expression.\n\n```typ\n#if x > 0 [positive] else [non-positive]\n```",
    },
    else: { detail: "(keyword) Else branch", doc: "Alternative branch of an `if` expression." },
    for: {
      detail: "(keyword) For loop",
      doc: "Iterates over an array, dictionary or range.\n\n```typ\n#for x in (1, 2, 3) [#x ]\n```",
    },
    while: {
      detail: "(keyword) While loop",
      doc: "Loops while a condition holds.\n\n```typ\n#while x < 10 { x += 1 }\n```",
    },
    in: { detail: "(keyword) Membership", doc: "The `in` operator tests membership." },
    break: { detail: "(keyword) Break", doc: "Exits the innermost loop." },
    continue: { detail: "(keyword) Continue", doc: "Skips to the next loop iteration." },
    return: {
      detail: "(keyword) Return",
      doc: "Returns a value from a function.\n\n```typ\n#let f(x) = { if x < 0 { return 0 }; x }\n```",
    },
    context: {
      detail: "(keyword) Context expression",
      doc: "Evaluates an expression with access to the surrounding document.\n\n```typ\n#context text.lang\n```",
    },
    as: {
      detail: "(keyword) Alias",
      doc: 'Renames an import: `#import "m.typ": f as g`.',
    },
    not: { detail: "(operator) Logical not", doc: "Negates a boolean." },
    and: { detail: "(operator) Logical and", doc: "Logical conjunction." },
    or: { detail: "(operator) Logical or", doc: "Logical disjunction." },

    // ── Constants ─────────────────────────────────────────────────
    none: { detail: "(constant) none", doc: "The absence of a value." },
    auto: { detail: "(constant) auto", doc: "A value chosen automatically by the layout." },
    true: { detail: "(constant) bool", doc: "Boolean truth." },
    false: { detail: "(constant) bool", doc: "Boolean falsity." },
    self: { detail: "(constant) self", doc: "A function's implicit self argument (from `with`)." },

    // ── Foundations ───────────────────────────────────────────────
    content: {
      detail: "(type) content",
      doc: "A piece of document content, produced by markup or functions.",
    },
    type: { detail: "(type) type", doc: "The type of a value." },
    module: { detail: "(type) module", doc: "A module imported with `import`." },
    function: { detail: "(type) function", doc: "A function value." },
    arguments: { detail: "(type) arguments", doc: "Captured arguments, forwardable with `..args`." },
    array: {
      detail: "(type) array",
      doc: "A sequence of values: `(1, 2, 3)`.",
    },
    dictionary: { detail: "(type) dictionary", doc: 'A map with string keys: `(a: 1, b: 2)`.' },
    str: { detail: "(type) str", doc: 'A string: `"text"`.' },
    int: { detail: "(type) int", doc: "An integer: `42`, `0xff`." },
    float: { detail: "(type) float", doc: "A floating-point number: `3.14`, `1e5`." },
    bool: { detail: "(type) bool", doc: "A boolean: `true` or `false`." },

    // ── Common functions ─────────────────────────────────────────
    text: {
      detail: "text(size, fill, weight, style, font, ...) → content",
      doc: "Customizes text appearance.\n\n```typ\n#text(fill: red)[Warning]\n```",
    },
    par: {
      detail: "par(justify, leading, spacing, ...) → content",
      doc: "Customizes paragraphs.\n\n```typ\n#par(justify: true)[...]\n```",
    },
    page: {
      detail: "page(paper, margin, numbering, columns, ...) → content",
      doc: 'Configures the page and its margins.\n\n```typ\n#set page(paper: "a4", margin: 2cm)\n```',
    },
    block: {
      detail: "block(width, height, fill, inset, radius, ...) → content",
      doc: "A layout container for arbitrary content.\n\n```typ\n#block(fill: luma(230), inset: 8pt)[Note]\n```",
    },
    box: {
      detail: "box(width, height, fill, stroke, inset, radius, ...) → content",
      doc: "An inline container with a fixed size.",
    },
    grid: {
      detail: "grid(columns, rows, gutter, ...) → content",
      doc: "A grid layout.\n\n```typ\n#grid(columns: (1fr, 1fr), [A], [B])\n```",
    },
    table: {
      detail: "table(columns, rows, gutter, stroke, ...) → content",
      doc: "A table layout.\n\n```typ\n#table(columns: 2, [A], [B])\n```",
    },
    columns: { detail: "columns(count, gutter, ...) → content", doc: "Splits content into columns." },
    stack: { detail: "stack(dir, spacing, ...) → content", doc: "Stacks content in a direction." },
    align: { detail: "align(alignment, ...) → content", doc: "Aligns content horizontally or vertically." },
    place: { detail: "place(alignment, dx, dy, ...) → content", doc: "Places content at a position." },
    pad: { detail: "pad(left, top, right, bottom, ...) → content", doc: "Adds padding around content." },
    move: { detail: "move(dx, dy, ...) → content", doc: "Moves content without affecting layout." },
    scale: { detail: "scale(factor, origin, ...) → content", doc: "Scales content." },
    rotate: { detail: "rotate(angle, origin, ...) → content", doc: "Rotates content." },
    hide: { detail: "hide(content) → content", doc: "Hides content from the output." },
    measure: { detail: "measure(content) → dictionary", doc: "Measures the dimensions of content." },
    layout: { detail: "layout(size => content) → content", doc: "Accesses the outer container size." },
    rect: { detail: "rect(width, height, fill, stroke, radius, ...) → content", doc: "A rectangle." },
    circle: { detail: "circle(radius, fill, stroke, ...) → content", doc: "A circle." },
    line: { detail: "line(start, end, length, angle, stroke, ...) → content", doc: "A line." },
    image: { detail: "image(path, width, height, fit, ...) → content", doc: 'Embeds an image.\n\n```typ\n#image("photo.png", width: 80%)\n```' },
    figure: {
      detail: "figure(body, caption, supplement, kind, ...) → content",
      doc: "A figure with an optional caption.\n\n```typ\n#figure(image(\"a.png\"), caption: [A cat])\n```",
    },
    link: { detail: "link(dest, body) → content", doc: "A hyperlink." },
    ref: { detail: "ref(target, supplement, form) → content", doc: "A reference to a label." },
    cite: { detail: "cite(label, form) → content", doc: "A citation." },
    footnote: { detail: "footnote(body, numbering, ...) → content", doc: "A footnote." },
    quote: { detail: "quote(block, attribution, ...) → content", doc: "A block quote." },
    strong: { detail: "strong(body) → content", doc: "Strong emphasis (markup `*strong*`)." },
    emph: { detail: "emph(body) → content", doc: "Emphasis (markup `_emph_`)." },
    raw: { detail: "raw(text, lang, block, ...) → content", doc: "Raw text or code (markup backticks)." },
    upper: { detail: "upper(text) → content", doc: "Uppercases text." },
    lower: { detail: "lower(text) → content", doc: "Lowercases text." },
    smallcaps: { detail: "smallcaps(body) → content", doc: "Small caps." },
    highlight: { detail: "highlight(fill, body) → content", doc: "Highlighted text." },
    underline: { detail: "underline(stroke, body) → content", doc: "Underlined content." },
    overline: { detail: "overline(stroke, body) → content", doc: "Overlined content." },
    strike: { detail: "strike(stroke, body) → content", doc: "Struck-through content." },
    sub: { detail: "sub(body) → content", doc: "Subscript text." },
    super: { detail: "super(body) → content", doc: "Superscript text." },
    heading: { detail: "heading(level, body, numbering, ...) → content", doc: "A section heading (markup `= Heading`)." },
    outline: { detail: "outline(title, depth, indent, ...) → content", doc: "A table of contents." },
    list: { detail: "list(marker, indent, ...) → content", doc: "A bullet list (markup `- item`)." },
    enum: { detail: "enum(numbering, start, ...) → content", doc: "A numbered list (markup `+ item`)." },
    terms: { detail: "terms(tight, ...) → content", doc: "A term list (markup `/ Term: ...`)." },
    numbering: { detail: "numbering(pattern, ...) → function", doc: "Customizes heading / enum numbering." },
    parbreak: { detail: "parbreak() → content", doc: "A paragraph break." },
    linebreak: { detail: "linebreak(justify) → content", doc: "A line break." },
    h: { detail: "h(amount) → content", doc: "Horizontal spacing." },
    v: { detail: "v(amount) → content", doc: "Vertical spacing." },
    pdf: { detail: "pdf.embed(path, ...) → content", doc: "Embeds a PDF page." },
    rgb: { detail: "rgb(r, g, b, a) → color", doc: "An RGB color." },
    luma: { detail: "luma(lightness) → color", doc: "A grayscale color." },
    cmyk: { detail: "cmyk(c, m, y, k) → color", doc: "A CMYK color." },
    decimal: { detail: "decimal(number) → str", doc: "Formats a number as decimal." },
    repr: { detail: "repr(value) → str", doc: "A developer-facing representation of a value." },
    panic: { detail: "panic(message)", doc: "Aborts evaluation with an error." },

    // ── Math ─────────────────────────────────────────────────────
    "math.attach": { detail: "attach(base, t, b, tl, tr, bl, br)", doc: "Attachments (superscript / subscript)." },
    "math.frac": { detail: "frac(num, denom)", doc: "A fraction." },
    "math.sqrt": { detail: "sqrt(value)", doc: "A square root." },
    "math.root": { detail: "root(index, radicand)", doc: "An n-th root." },
    "math.vec": { detail: "vec(..children)", doc: "A column vector." },
    "math.mat": { detail: "mat(..rows)", doc: "A matrix." },
    "math.cases": { detail: "cases(..branches)", doc: "A cases / piecewise expression." },
    "math.binom": { detail: "binom(n, k)", doc: "A binomial coefficient." },
    "math.eq": { detail: "eq(block, numbering, ...)", doc: "An equation." },
    "math.pi": { detail: "math.pi → angle", doc: "The circle constant π." },
    "math.tau": { detail: "math.tau → angle", doc: "The circle constant τ = 2π." },
    "math.e": { detail: "math.e → float", doc: "Euler's number e." },
    "math.inf": { detail: "math.inf → float", doc: "Positive infinity." },
    "math.nan": { detail: "math.nan → float", doc: "Not-a-number." },
    "math.abs": { detail: "math.abs(x) → number", doc: "Absolute value." },
    "math.floor": { detail: "math.floor(x) → int", doc: "Rounds down." },
    "math.ceil": { detail: "math.ceil(x) → int", doc: "Rounds up." },
    "math.round": { detail: "math.round(x) → int", doc: "Rounds to the nearest integer." },
    "math.min": { detail: "math.min(..values)", doc: "The minimum of the arguments." },
    "math.max": { detail: "math.max(..values)", doc: "The maximum of the arguments." },
    "math.pow": { detail: "math.pow(base, exp)", doc: "Exponentiation." },
    "math.exp": { detail: "math.exp(x)", doc: "The exponential function." },
    "math.ln": { detail: "math.ln(x)", doc: "The natural logarithm." },
    "math.log": { detail: "math.log(base, value)", doc: "A logarithm." },
    "math.sin": { detail: "math.sin(angle)", doc: "Sine." },
    "math.cos": { detail: "math.cos(angle)", doc: "Cosine." },
    "math.tan": { detail: "math.tan(angle)", doc: "Tangent." },
    "math.fact": { detail: "math.fact(n)", doc: "The factorial of n." },
    "math.sum": { detail: "math.sum(..args)", doc: "A summation." },
    "math.product": { detail: "math.product(..args)", doc: "A product." },
    "math.integral": { detail: "math.integral(..args)", doc: "An integral." },
    "math.display": { detail: "math.display(content)", doc: "Block-level math." },
    "math.inline": { detail: "math.inline(content)", doc: "Inline math." },

    // ── Calc (numeric) library ───────────────────────────────────
    "calc.abs": { detail: "calc.abs(x) → number", doc: "Absolute value." },
    "calc.pow": { detail: "calc.pow(base, exp) → number", doc: "Exponentiation." },
    "calc.exp": { detail: "calc.exp(x) → float", doc: "The exponential function." },
    "calc.ln": { detail: "calc.ln(x) → float", doc: "The natural logarithm." },
    "calc.log": { detail: "calc.log(base, value) → float", doc: "A logarithm." },
    "calc.sqrt": { detail: "calc.sqrt(x) → float", doc: "The square root." },
    "calc.root": { detail: "calc.root(index, radicand) → float", doc: "An n-th root." },
    "calc.floor": { detail: "calc.floor(x) → int", doc: "Rounds down." },
    "calc.ceil": { detail: "calc.ceil(x) → int", doc: "Rounds up." },
    "calc.round": {
      detail: "calc.round(x, digits) → number",
      doc: "Rounds to the nearest number with `digits` decimal places.\n\n```typ\n#calc.round(3.14159, digits: 2) // 3.14\n```",
    },
    "calc.trunc": { detail: "calc.trunc(x) → int", doc: "Truncates toward zero." },
    "calc.fract": { detail: "calc.fract(x) → number", doc: "The fractional part." },
    "calc.min": { detail: "calc.min(..values)", doc: "The minimum of the arguments." },
    "calc.max": { detail: "calc.max(..values)", doc: "The maximum of the arguments." },
    "calc.clamp": { detail: "calc.clamp(value, min, max)", doc: "Clamps a value into a range." },
    "calc.gcd": { detail: "calc.gcd(a, b) → int", doc: "Greatest common divisor." },
    "calc.lcm": { detail: "calc.lcm(a, b) → int", doc: "Least common multiple." },
    "calc.fact": { detail: "calc.fact(n) → int", doc: "The factorial of n." },
    "calc.perm": { detail: "calc.perm(n, k) → int", doc: "The number of permutations." },
    "calc.binom": { detail: "calc.binom(n, k) → int", doc: "The binomial coefficient." },
    "calc.quo": { detail: "calc.quo(a, b) → int", doc: "The quotient of a division." },
    "calc.rem": { detail: "calc.rem(a, b) → number", doc: "The remainder of a division." },
    "calc.mod": { detail: "calc.mod(a, b) → number", doc: "The modulo of a division." },
    "calc.even": { detail: "calc.even(n) → bool", doc: "Whether a number is even." },
    "calc.odd": { detail: "calc.odd(n) → bool", doc: "Whether a number is odd." },
    "calc.norm": { detail: "calc.norm(value) → float", doc: "The Euclidean norm of an array or dictionary." },
    "calc.sin": { detail: "calc.sin(angle) → float", doc: "Sine." },
    "calc.cos": { detail: "calc.cos(angle) → float", doc: "Cosine." },
    "calc.tan": { detail: "calc.tan(angle) → float", doc: "Tangent." },
    "calc.atan2": { detail: "calc.atan2(a, b) → angle", doc: "The two-argument arctangent." },
    "calc.hypot": { detail: "calc.hypot(a, b) → float", doc: "The length of the hypotenuse." },
    "calc.pi": { detail: "calc.pi → float", doc: "The circle constant π." },
    "calc.tau": { detail: "calc.tau → float", doc: "The circle constant τ = 2π." },
    "calc.e": { detail: "calc.e → float", doc: "Euler's number e." },
    "calc.inf": { detail: "calc.inf → float", doc: "Positive infinity." },

    // ── Layout / color namespaces ───────────────────────────────
    "layout.width": { detail: "layout.width → length", doc: "The width of the outer container." },
    "layout.height": { detail: "layout.height → length", doc: "The height of the outer container." },
    "layout.size": { detail: "layout.size → size", doc: "The size of the outer container." },
    "color.rgb": { detail: "color.rgb(r, g, b, a) → color", doc: "An RGB color." },
    "color.luma": { detail: "color.luma(lightness) → color", doc: "A grayscale color." },
    "color.cmyk": { detail: "color.cmyk(c, m, y, k) → color", doc: "A CMYK color." },
    "pdf.embed": { detail: "pdf.embed(path, page) → content", doc: "Embeds a PDF page." },
    "datetime.today": { detail: "datetime.today() → datetime", doc: "The current date." },
    "datetime.now": { detail: "datetime.now() → datetime", doc: "The current date and time." },

    // ── String / collection methods ─────────────────────────────
    "str.len": { detail: "str.len() → int", doc: "The number of Unicode grapheme clusters." },
    "str.first": { detail: "str.first() → str", doc: "The first grapheme cluster." },
    "str.last": { detail: "str.last() → str", doc: "The last grapheme cluster." },
    "str.at": { detail: "str.at(index) → str", doc: "The grapheme cluster at an index." },
    "str.slice": { detail: "str.slice(start, end) → str", doc: "A substring." },
    "str.split": { detail: "str.split(separator) → array", doc: "Splits into an array of strings." },
    "str.trim": { detail: "str.trim(pattern, at) → str", doc: "Trims surrounding whitespace." },
    "str.replace": { detail: "str.replace(pattern, replacement) → str", doc: "Replaces matches." },
    "str.contains": { detail: "str.contains(pattern) → bool", doc: "Tests for a substring." },
    "str.starts-with": { detail: "str.starts-with(prefix) → bool", doc: "Tests a prefix." },
    "str.ends-with": { detail: "str.ends-with(suffix) → bool", doc: "Tests a suffix." },
    "str.find": { detail: "str.find(pattern) → int | none", doc: "First match position." },
    "str.rev": { detail: "str.rev() → str", doc: "Reverses the string." },
    "str.upper": { detail: "str.upper() → str", doc: "Uppercases." },
    "str.lower": { detail: "str.lower() → str", doc: "Lowercases." },
    "array.len": { detail: "array.len() → int", doc: "The number of elements." },
    "array.first": { detail: "array.first() → any", doc: "The first element." },
    "array.last": { detail: "array.last() → any", doc: "The last element." },
    "array.at": { detail: "array.at(index) → any", doc: "The element at an index." },
    "array.slice": { detail: "array.slice(start, end) → array", doc: "A sub-array." },
    "array.push": { detail: "array.push(value)", doc: "Appends an element." },
    "array.pop": { detail: "array.pop() → any", doc: "Removes and returns the last element." },
    "array.map": { detail: "array.map(f) → array", doc: "Applies `f` to each element." },
    "array.filter": { detail: "array.filter(f) → array", doc: "Keeps elements satisfying `f`." },
    "array.fold": { detail: "array.fold(init, f) → any", doc: "Folds over the elements." },
    "array.sum": { detail: "array.sum() → number", doc: "Sums numeric elements." },
    "array.join": { detail: "array.join(separator) → content", doc: "Joins elements." },
    "array.contains": { detail: "array.contains(value) → bool", doc: "Tests membership." },
    "array.rev": { detail: "array.rev() → array", doc: "Reverses the array." },
    "array.sorted": { detail: "array.sorted(key) → array", doc: "A sorted copy." },
    "dict.len": { detail: "dict.len() → int", doc: "The number of pairs." },
    "dict.keys": { detail: "dict.keys() → array", doc: "The keys." },
    "dict.values": { detail: "dict.values() → array", doc: "The values." },
    "dict.pairs": { detail: "dict.pairs() → array", doc: "Key-value pairs." },
    "dict.at": { detail: "dict.at(key) → any", doc: "The value for a key." },
    "dict.insert": { detail: "dict.insert(key, value)", doc: "Inserts a pair." },
    "dict.remove": { detail: "dict.remove(key) → any", doc: "Removes a key." },
  };

  // Namespace members for dot completion.
  const namespaceMembers: Record<string, string[]> = {
    math: [
      "pi", "tau", "e", "inf", "nan", "abs", "sqrt", "root", "floor", "ceil",
      "round", "min", "max", "pow", "exp", "ln", "log", "sin", "cos", "tan",
      "asin", "acos", "atan", "fact", "binomial", "gcd", "lcm", "mod", "sum",
      "product", "integral", "attach", "frac", "vec", "mat", "cases", "binom",
      "eq", "display", "inline", "eval", "without", "cancel", "accent", "op",
      "class", "primes", "compose", "stretch", "limits", "scripts", "serif",
      "sans", "frak", "cal", "bb", "upright", "bold", "italic", "arrow",
      "overline", "underline", "overbrace", "underbrace",
    ],
    str: [
      "len", "first", "last", "at", "slice", "clusters", "codepoints", "split",
      "trim", "replace", "contains", "starts-with", "ends-with", "find",
      "position", "match", "matches", "rev", "upper", "lower", "normalize",
      "to-unicode",
    ],
    array: [
      "len", "first", "last", "at", "slice", "push", "pop", "insert", "remove",
      "map", "filter", "filter-map", "fold", "sum", "product", "join",
      "contains", "find", "position", "rev", "sorted", "dedup", "zip",
      "flatten", "chunks", "windows", "enumerate", "range", "intersperse",
    ],
    dict: ["len", "at", "keys", "values", "pairs", "insert", "remove", "get", "first", "last"],
    content: ["func", "location", "text", "at", "fields", "has", "repr"],
    sys: ["version", "inputs", "outputs"],
    figure: ["caption", "kind", "supplement", "body"],
    calc: [
      "pi", "tau", "e", "inf", "abs", "pow", "exp", "ln", "log", "sqrt",
      "root", "sin", "cos", "tan", "asin", "acos", "atan", "sinh", "cosh",
      "tanh", "floor", "ceil", "round", "trunc", "fract", "min", "max",
      "clamp", "gcd", "lcm", "fact", "perm", "binom", "quo", "rem", "mod",
      "even", "odd", "norm", "atan2", "hypot",
    ],
    layout: ["width", "height", "size", "measure", "page"],
    color: ["rgb", "cmyk", "luma", "oklab", "oklch", "linear-rgb"],
    pdf: ["embed"],
    datetime: ["today", "now"],
  };

  // ────────────────────────────────────────────────────────────────────
  //  5. CODE SNIPPETS
  // ────────────────────────────────────────────────────────────────────
  const snippets: {
    label: string;
    detail: string;
    insertText: string;
    doc: string;
  }[] = [
    {
      label: "heading",
      detail: "Heading",
      insertText: "= ${1:Heading}\n\n${0}",
      doc: "A section heading.",
    },
    {
      label: "heading2",
      detail: "Subheading",
      insertText: "== ${1:Subheading}\n\n${0}",
      doc: "A second-level heading.",
    },
    {
      label: "strong",
      detail: "Strong emphasis",
      insertText: "*${0:strong}*",
      doc: "Bold text.",
    },
    {
      label: "emph",
      detail: "Emphasis",
      insertText: "_${0:emphasis}_",
      doc: "Italic text.",
    },
    {
      label: "list",
      detail: "Bullet list",
      insertText: "- ${1:first}\n- ${2:second}\n- ${0:third}",
      doc: "A bullet list.",
    },
    {
      label: "enum",
      detail: "Numbered list",
      insertText: "+ ${1:first}\n+ ${2:second}\n+ ${0:third}",
      doc: "A numbered list.",
    },
    {
      label: "terms",
      detail: "Term list",
      insertText: "/ ${1:Term}: ${0:description}",
      doc: "A term list.",
    },
    {
      label: "raw-inline",
      detail: "Inline raw",
      insertText: "`${0:code}`",
      doc: "Inline code / raw text.",
    },
    {
      label: "raw-block",
      detail: "Raw code block",
      insertText: "```${1:rust}\n${0}\n```",
      doc: "A raw code block.",
    },
    {
      label: "math-inline",
      detail: "Inline math",
      insertText: "$${0:x^2}$",
      doc: "Inline math.",
    },
    {
      label: "math-block",
      detail: "Block math",
      insertText: "$ ${1:x^2} $\n${0}",
      doc: "Block-level math.",
    },
    {
      label: "equation",
      detail: "Equation",
      insertText: "#math.equation(block: true)[$ ${0:x^2} $]",
      doc: "A numbered / block equation.",
    },
    {
      label: "let",
      detail: "Let binding",
      insertText: "#let ${1:name} = ${0:value}",
      doc: "Bind a value to a name.",
    },
    {
      label: "let-fn",
      detail: "Function definition",
      insertText: "#let ${1:name}(${2:x}) = ${0:body}",
      doc: "Define a function.",
    },
    {
      label: "let-fn-block",
      detail: "Function with body",
      insertText: "#let ${1:name}(${2:x}) = {\n  ${0}\n}",
      doc: "Define a function with a code block body.",
    },
    {
      label: "set",
      detail: "Set rule",
      insertText: "#set ${1:text}(size: ${0:12pt})",
      doc: "Set style properties for an element.",
    },
    {
      label: "show",
      detail: "Show rule",
      insertText: "#show ${1:heading}: it => ${0:[*#it.body*]}",
      doc: "Transform or replace elements.",
    },
    {
      label: "show-set",
      detail: "Show-set rule",
      insertText: "#show ${1:heading}: set ${0:text}(fill: blue)",
      doc: "Conditionally apply a set rule.",
    },
    {
      label: "if",
      detail: "Conditional",
      insertText: "#if ${1:condition} [\n  ${2}\n] else [\n  ${0}\n]",
      doc: "Conditional expression with content blocks.",
    },
    {
      label: "if-block",
      detail: "Conditional (code)",
      insertText: "#if ${1:condition} {\n  ${0}\n}",
      doc: "Conditional expression with a code block.",
    },
    {
      label: "for",
      detail: "For loop",
      insertText: "#for ${1:x} in ${2:items} [\n  ${0:#x}\n]",
      doc: "Iterate over a collection.",
    },
    {
      label: "while",
      detail: "While loop",
      insertText: "#while ${1:condition} {\n  ${0}\n}",
      doc: "Loop while a condition holds.",
    },
    {
      label: "import",
      detail: "Import module",
      insertText: '#import "${0:module.typ}"',
      doc: "Import a module.",
    },
    {
      label: "import-items",
      detail: "Import selected items",
      insertText: '#import "${1:module.typ}": ${0:item}',
      doc: "Import specific items from a module.",
    },
    {
      label: "include",
      detail: "Include file",
      insertText: '#include "${0:file.typ}"',
      doc: "Include another file as content.",
    },
    {
      label: "label",
      detail: "Label",
      insertText: "<${0:name}>",
      doc: "Attach a label for references.",
    },
    {
      label: "ref",
      detail: "Reference",
      insertText: "@${0:name}",
      doc: "Reference a label.",
    },
    {
      label: "figure",
      detail: "Figure",
      insertText:
        '#figure(\n  image("${1:path}", width: ${2:80%}),\n  caption: [${0:Caption}],\n)',
      doc: "A figure with a caption.",
    },
    {
      label: "table",
      detail: "Table",
      insertText:
        "#table(\n  columns: ${1:2},\n  [${2:A}], [${3:B}],\n  [${4:C}], [${0:D}],\n)",
      doc: "A table layout.",
    },
    {
      label: "grid",
      detail: "Grid",
      insertText: "#grid(\n  columns: (${1:1fr, 1fr}),\n  [${2}], [${3}],\n  [${4}], [${0}],\n)",
      doc: "A grid layout.",
    },
    {
      label: "page-setup",
      detail: "Page setup",
      insertText:
        '#set page(\n  paper: "${1:a4}",\n  margin: (x: ${2:2cm}, y: ${3:2cm}),\n  numbering: "${0:1}",\n)',
      doc: "Configure page size, margins and numbering.",
    },
    {
      label: "text-set",
      detail: "Text setup",
      insertText: '#set text(font: "${1:Linux Libertine}", size: ${0:11pt})',
      doc: "Configure the default text font and size.",
    },
    {
      label: "footnote",
      detail: "Footnote",
      insertText: "#footnote[${0:text}]",
      doc: "A footnote.",
    },
    {
      label: "link",
      detail: "Link",
      insertText: '#link("${1:https://example.com}")[${0:text}]',
      doc: "A hyperlink.",
    },
    {
      label: "context",
      detail: "Context expression",
      insertText: "#context ${0:text.lang}",
      doc: "Access document context.",
    },
    {
      label: "template",
      detail: "Document template",
      insertText:
        '#set page(paper: "a4", margin: 2cm)\n#set text(size: 11pt)\n\n${0}\n',
      doc: "A minimal document scaffold.",
    },
  ];

  // ────────────────────────────────────────────────────────────────────
  //  6. SYMBOL PARSING (shared by completion / outline / definition)
  // ────────────────────────────────────────────────────────────────────
  interface TypstSymbol {
    name: string;
    kind: "heading" | "function" | "value" | "import";
    level: number;
    topLevel: boolean;
    line: number;
    column: number;
    endColumn: number;
    detail: string;
    params: string | null;
  }

  const letPattern = new RegExp(
    "^\\s*(?:#\\s*)?let\\s+(" + IDENT_SOURCE + ")\\s*(?:\\(([^)]*)\\))?\\s*=",
  );
  const headingPattern = /^\s*(=+)\s+(.*)$/;
  const importPattern =
    /^\s*#?\s*import\s+"[^"]*"\s*(?::\s*(.+))?$/;

  function parseSymbols(model: Monaco.editor.ITextModel): TypstSymbol[] {
    const lines = model.getLinesContent();
    const symbols: TypstSymbol[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim()) continue;
      const topLevel = /^\S/.test(line);

      const heading = line.match(headingPattern);
      if (heading) {
        const name = heading[2].trim();
        if (name) {
          const column = line.indexOf(name) + 1;
          symbols.push({
            name,
            kind: "heading",
            level: heading[1].length,
            topLevel,
            line: i + 1,
            column,
            endColumn: column + name.length,
            detail: line.trim(),
            params: null,
          });
        }
        continue;
      }

      const binding = line.match(letPattern);
      if (binding) {
        const name = binding[1];
        const column = line.indexOf(name) + 1;
        symbols.push({
          name,
          kind: binding[2] !== undefined ? "function" : "value",
          level: 0,
          topLevel,
          line: i + 1,
          column,
          endColumn: column + name.length,
          detail: line.trim(),
          params: binding[2] ?? null,
        });
        continue;
      }

      const imported = line.match(importPattern);
      if (imported && imported[1]) {
        // `#import "m.typ": a, b as c`
        for (const part of imported[1].split(",")) {
          const alias = part.trim().split(/\s+as\s+/).pop() ?? "";
          const name = alias.trim();
          if (!name || !IDENT_RE.test(name)) continue;
          const column = line.indexOf(name) + 1;
          if (column <= 0) continue;
          symbols.push({
            name,
            kind: "import",
            level: 0,
            topLevel,
            line: i + 1,
            column,
            endColumn: column + name.length,
            detail: line.trim(),
            params: null,
          });
        }
      }
    }

    return symbols;
  }

  function collectLabels(model: Monaco.editor.ITextModel): string[] {
    const labels = new Set<string>();
    const re = /<([\w.:-]+)>/g;
    for (const line of model.getLinesContent()) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(line)) !== null) labels.add(m[1]);
    }
    return [...labels];
  }

  function symbolKind(kind: TypstSymbol["kind"]) {
    switch (kind) {
      case "heading":
        return monaco.languages.SymbolKind.String;
      case "function":
        return monaco.languages.SymbolKind.Function;
      case "value":
        return monaco.languages.SymbolKind.Variable;
      case "import":
        return monaco.languages.SymbolKind.Module;
    }
  }

  function completionKind(kind: TypstSymbol["kind"]) {
    switch (kind) {
      case "heading":
        return monaco.languages.CompletionItemKind.Text;
      case "function":
        return monaco.languages.CompletionItemKind.Function;
      case "value":
        return monaco.languages.CompletionItemKind.Variable;
      case "import":
        return monaco.languages.CompletionItemKind.Module;
    }
  }

  // ────────────────────────────────────────────────────────────────────
  //  7. BINDING / OCCURRENCE HELPERS (rename, references)
  // ────────────────────────────────────────────────────────────────────
  function escapeRegex(value: string) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  const isIdentChar = (ch: string | undefined) =>
    ch !== undefined && /[\w\u00a1-\uffff-]/.test(ch);

  type Occurrence = { line: number; startColumn: number; endColumn: number };

  function findOccurrences(
    model: Monaco.editor.ITextModel,
    name: string,
  ): Occurrence[] {
    const occurrences: Occurrence[] = [];
    const re = new RegExp(escapeRegex(name), "g");
    const lines = model.getLinesContent();
    for (let i = 0; i < lines.length; i++) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(lines[i])) !== null) {
        const start = m.index;
        const end = start + name.length;
        if (isIdentChar(lines[i][start - 1])) continue;
        if (isIdentChar(lines[i][end])) continue;
        occurrences.push({
          line: i + 1,
          startColumn: start + 1,
          endColumn: end + 1,
        });
      }
    }
    return occurrences;
  }

  function findDeclaration(
    model: Monaco.editor.ITextModel,
    name: string,
  ): Occurrence | null {
    const lines = model.getLinesContent();
    const binding = new RegExp(
      "^\\s*(?:#\\s*)?let\\s+" + escapeRegex(name) + "\\b",
    );
    for (let i = 0; i < lines.length; i++) {
      if (!binding.test(lines[i])) continue;
      const column = lines[i].indexOf(name) + 1;
      return { line: i + 1, startColumn: column, endColumn: column + name.length };
    }
    // A reference `@name` resolves to its `<name>` label.
    const label = new RegExp("<" + escapeRegex(name) + ">");
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(label);
      if (!m) continue;
      const column = m.index! + 2;
      return { line: i + 1, startColumn: column, endColumn: column + name.length };
    }
    return null;
  }

  // ────────────────────────────────────────────────────────────────────
  //  8. COMPLETION PROVIDER (autocomplete + snippets)
  // ────────────────────────────────────────────────────────────────────
  const keywordItems = [
    "let", "set", "show", "import", "include", "if", "else", "for", "while",
    "in", "break", "continue", "return", "context", "as", "not", "and", "or",
    "none", "auto", "true", "false", "self",
  ];

  const foundationItems = [
    "content", "type", "module", "function", "arguments", "array", "dictionary",
    "str", "int", "float", "bool", "label", "selector", "datetime",
  ];

  const functionItems = [
    "text", "par", "page", "block", "box", "grid", "table", "columns", "stack",
    "align", "place", "pad", "move", "scale", "rotate", "hide", "measure",
    "layout", "rect", "circle", "line", "image", "figure", "link", "ref", "cite",
    "footnote", "quote", "strong", "emph", "raw", "upper", "lower", "smallcaps",
    "highlight", "underline", "overline", "strike", "sub", "super", "heading",
    "outline", "list", "enum", "terms", "numbering", "parbreak", "linebreak", "h",
    "v", "pdf", "rgb", "luma", "cmyk", "decimal", "repr", "panic",
  ];

  const mathItems = [
    "math.attach", "math.frac", "math.sqrt", "math.root", "math.vec", "math.mat",
    "math.cases", "math.binom", "math.eq", "math.pi", "math.tau", "math.e",
    "math.inf", "math.nan", "math.abs", "math.floor", "math.ceil", "math.round",
    "math.min", "math.max", "math.pow", "math.exp", "math.ln", "math.log",
    "math.sin", "math.cos", "math.tan", "math.fact", "math.sum", "math.product",
    "math.integral", "math.display", "math.inline",
  ];

  monaco.languages.registerCompletionItemProvider(LANG_ID, {
    triggerCharacters: [".", "#", "@", "<", " "],
    provideCompletionItems: function (model, position) {
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };
      const suggestions: Monaco.languages.CompletionItem[] = [];

      // Namespace member completion after a dot (e.g. `math.` or `array.`).
      const lineContent = model.getLineContent(position.lineNumber);
      const before = lineContent.substring(0, position.column - 1);
      const dotMatch = before.match(/([A-Za-z_][\w-]*)\.(\w*)$/);
      if (dotMatch && namespaceMembers[dotMatch[1]]) {
        const namespace = dotMatch[1];
        for (const member of namespaceMembers[namespace]) {
          const info = docs[namespace + "." + member];
          suggestions.push({
            label: member,
            kind: monaco.languages.CompletionItemKind.Method,
            insertText: member,
            detail: info ? info.detail : namespace + "." + member,
            documentation: {
              value:
                info?.doc ??
                "Member `" + member + "` of the `" + namespace + "` namespace.",
            },
            range,
            sortText: "0_" + member,
          });
        }
        return { suggestions };
      }

      // Snippets (highest priority).
      for (const snippet of snippets) {
        suggestions.push({
          label: snippet.label,
          kind: monaco.languages.CompletionItemKind.Snippet,
          insertText: snippet.insertText,
          insertTextRules:
            monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          documentation: { value: snippet.doc },
          detail: "Snippet: " + snippet.detail,
          range,
          sortText: "0_" + snippet.label,
        });
      }

      // Keywords / constants.
      for (const keyword of keywordItems) {
        const info = docs[keyword];
        suggestions.push({
          label: keyword,
          kind: monaco.languages.CompletionItemKind.Keyword,
          insertText: keyword,
          detail: info ? info.detail : "(keyword) " + keyword,
          documentation: info ? { value: info.doc } : undefined,
          range,
          sortText: "2_" + keyword,
        });
      }

      // Types / foundations.
      for (const type of foundationItems) {
        const info = docs[type];
        suggestions.push({
          label: type,
          kind: monaco.languages.CompletionItemKind.Class,
          insertText: type,
          detail: info ? info.detail : "(type) " + type,
          documentation: info ? { value: info.doc } : undefined,
          range,
          sortText: "3_" + type,
        });
      }

      // Built-in functions.
      for (const fn of functionItems) {
        const info = docs[fn];
        suggestions.push({
          label: fn,
          kind: monaco.languages.CompletionItemKind.Function,
          insertText: fn,
          detail: info ? info.detail : "(function) " + fn,
          documentation: info ? { value: info.doc } : undefined,
          range,
          sortText: "4_" + fn,
        });
      }

      // Math library.
      for (const fn of mathItems) {
        const info = docs[fn];
        suggestions.push({
          label: fn,
          kind: monaco.languages.CompletionItemKind.Function,
          insertText: fn,
          detail: info ? info.detail : fn,
          documentation: info ? { value: info.doc } : undefined,
          range,
          sortText: "4_" + fn,
        });
      }

      // Labels after `@` or `<`.
      for (const label of collectLabels(model)) {
        suggestions.push({
          label: label,
          kind: monaco.languages.CompletionItemKind.Reference,
          insertText: label,
          detail: "(label) " + label,
          range,
          sortText: "1_" + label,
        });
      }

      // User-defined bindings in this file.
      const seen = new Set<string>();
      for (const symbol of parseSymbols(model)) {
        if (symbol.kind === "heading" || seen.has(symbol.name)) continue;
        seen.add(symbol.name);
        suggestions.push({
          label: symbol.name,
          kind: completionKind(symbol.kind),
          insertText:
            symbol.kind === "function" && symbol.params !== null
              ? symbol.name + "(" + symbol.params + ")"
              : symbol.name,
          detail:
            symbol.kind + (symbol.params !== null ? " (" + symbol.params + ")" : ""),
          documentation: { value: "```typ\n" + symbol.detail + "\n```" },
          range,
          sortText: "1_" + symbol.name,
        });
      }

      return { suggestions };
    },
  });

  // ────────────────────────────────────────────────────────────────────
  //  9. HOVER PROVIDER
  // ────────────────────────────────────────────────────────────────────
  monaco.languages.registerHoverProvider(LANG_ID, {
    provideHover: function (model, position) {
      const word = model.getWordAtPosition(position);
      if (!word) return null;

      const range = new monaco.Range(
        position.lineNumber,
        word.startColumn,
        position.lineNumber,
        word.endColumn,
      );

      // Dotted name under the cursor, e.g. `math.pi` or `array.len`.
      const lineContent = model.getLineContent(position.lineNumber);
      const upToWord = lineContent.substring(0, word.endColumn - 1);
      const dottedMatch = upToWord.match(/([A-Za-z_][\w-]*(?:\.[\w-]+)+)$/);
      if (dottedMatch) {
        const info = docs[dottedMatch[1]];
        if (info) {
          return {
            range,
            contents: [
              { value: "**" + info.detail + "**" },
              { value: info.doc },
            ],
          };
        }
        const [namespace] = dottedMatch[1].split(".");
        if (namespaceMembers[namespace]?.includes(word.word)) {
          return {
            range,
            contents: [
              { value: "**" + namespace + "." + word.word + "**" },
              {
                value: "Member of the `" + namespace + "` namespace.",
              },
            ],
          };
        }
      }

      const info = docs[word.word];
      if (info) {
        return {
          range,
          contents: [
            { value: "**" + info.detail + "**" },
            { value: info.doc },
          ],
        };
      }

      // User-defined symbol.
      const symbol = parseSymbols(model).find((s) => s.name === word.word);
      if (symbol) {
        return {
          range,
          contents: [
            {
              value:
                "**(`" +
                symbol.kind +
                "`) " +
                symbol.name +
                (symbol.params !== null ? "(" + symbol.params + ")" : "") +
                "**",
            },
            { value: "```typ\n" + symbol.detail + "\n```" },
            { value: "_Defined at line " + symbol.line + "_" },
          ],
        };
      }

      // Label / reference target.
      const label = collectLabels(model).find((l) => l === word.word);
      if (label) {
        return {
          range,
          contents: [{ value: "**Label `<" + label + ">`**" }],
        };
      }

      return null;
    },
  });

  // ────────────────────────────────────────────────────────────────────
  //  10. DEFINITION PROVIDER (GO TO DEFINITION)
  // ────────────────────────────────────────────────────────────────────
  monaco.languages.registerDefinitionProvider(LANG_ID, {
    provideDefinition: function (model, position) {
      const word = model.getWordAtPosition(position);
      if (!word) return null;

      // A binding resolves to its `#let` (or its `<label>`), if any.
      const declaration = findDeclaration(model, word.word);
      if (declaration) {
        return {
          uri: model.uri,
          range: new monaco.Range(
            declaration.line,
            declaration.startColumn,
            declaration.line,
            declaration.endColumn,
          ),
        };
      }

      return null;
    },
  });

  // ────────────────────────────────────────────────────────────────────
  //  11. REFERENCE PROVIDER (find all references)
  // ────────────────────────────────────────────────────────────────────
  monaco.languages.registerReferenceProvider(LANG_ID, {
    provideReferences: function (model, position) {
      const word = model.getWordAtPosition(position);
      if (!word) return [];
      return findOccurrences(model, word.word).map((occurrence) => ({
        uri: model.uri,
        range: new monaco.Range(
          occurrence.line,
          occurrence.startColumn,
          occurrence.line,
          occurrence.endColumn,
        ),
      }));
    },
  });

  // ────────────────────────────────────────────────────────────────────
  //  12. RENAME PROVIDER
  // ────────────────────────────────────────────────────────────────────
  monaco.languages.registerRenameProvider(LANG_ID, {
    resolveRenameLocation: function (model, position) {
      const word = model.getWordAtPosition(position);
      if (!word) return { rejectReason: "Cannot rename this element." };
      if (!IDENT_RE.test(word.word)) {
        return { rejectReason: "Not a renameable identifier." };
      }
      if (!findDeclaration(model, word.word)) {
        return { rejectReason: "No declaration found for `" + word.word + "`." };
      }
      return {
        range: new monaco.Range(
          position.lineNumber,
          word.startColumn,
          position.lineNumber,
          word.endColumn,
        ),
        text: word.word,
      };
    },
    provideRenameEdits: function (model, position, newName) {
      const word = model.getWordAtPosition(position);
      if (!word) return null;
      const occurrences = findOccurrences(model, word.word);
      if (occurrences.length === 0) return null;
      return {
        edits: occurrences.map((occurrence) => ({
          resource: model.uri,
          versionId: model.getVersionId(),
          textEdit: {
            range: new monaco.Range(
              occurrence.line,
              occurrence.startColumn,
              occurrence.line,
              occurrence.endColumn,
            ),
            text: newName,
          },
        })),
      };
    },
  });

  // ────────────────────────────────────────────────────────────────────
  //  13. DOCUMENT SYMBOL PROVIDER (outline)
  // ────────────────────────────────────────────────────────────────────
  monaco.languages.registerDocumentSymbolProvider(LANG_ID, {
    provideDocumentSymbols: function (model) {
      return parseSymbols(model)
        .filter((symbol) => symbol.kind === "heading" || symbol.topLevel)
        .map((symbol) => ({
          name: symbol.name,
          detail:
            symbol.params !== null ? "(" + symbol.params + ")" : symbol.detail,
          kind: symbolKind(symbol.kind),
          range: new monaco.Range(
            symbol.line,
            symbol.column,
            symbol.line,
            symbol.endColumn,
          ),
          selectionRange: new monaco.Range(
            symbol.line,
            symbol.column,
            symbol.line,
            symbol.endColumn,
          ),
          tags: [],
        }));
    },
  });

  // ────────────────────────────────────────────────────────────────────
  //  14. SIGNATURE HELP PROVIDER
  // ────────────────────────────────────────────────────────────────────
  const signatureHelp: Record<
    string,
    {
      label: string;
      documentation: string;
      parameters: { label: string; documentation: string }[];
    }
  > = {
    text: {
      label: "text(size, fill, weight, style, font, tracking, spacing, ...)",
      documentation: "Customizes text appearance.",
      parameters: [
        { label: "size: length", documentation: "Font size." },
        { label: "fill: color", documentation: "Text color." },
        { label: "weight: int | str", documentation: "Font weight (e.g. `bold`, 700)." },
        { label: "style: str", documentation: "Font style (`normal` or `italic`)." },
        { label: "font: str | array", documentation: "Font family." },
        { label: "...", documentation: "Further named arguments." },
      ],
    },
    page: {
      label: "page(paper, width, height, margin, numbering, columns, ...)",
      documentation: "Configures the page.",
      parameters: [
        { label: "paper: str", documentation: "Named paper size, e.g. `\"a4\"`." },
        { label: "width, height: length", documentation: "Custom page size." },
        { label: "margin: length | dictionary", documentation: "Page margins." },
        { label: "numbering: str | function", documentation: "Page numbering." },
        { label: "columns: int", documentation: "Number of text columns." },
        { label: "...", documentation: "Further named arguments." },
      ],
    },
    grid: {
      label: "grid(columns, rows, gutter, column-gutter, row-gutter, ...)",
      documentation: "A grid layout.",
      parameters: [
        { label: "columns: int | array | auto", documentation: "Column sizing." },
        { label: "rows: int | array | auto", documentation: "Row sizing." },
        { label: "gutter: length", documentation: "Space between cells." },
        { label: "...", documentation: "Further named arguments." },
      ],
    },
    table: {
      label: "table(columns, rows, gutter, stroke, fill, align, ...)",
      documentation: "A table layout.",
      parameters: [
        { label: "columns: int | array", documentation: "Number / sizing of columns." },
        { label: "rows: int | array", documentation: "Number / sizing of rows." },
        { label: "gutter: length", documentation: "Space between cells." },
        { label: "stroke: none | stroke", documentation: "Cell strokes." },
        { label: "...", documentation: "Further named arguments." },
      ],
    },
    image: {
      label: "image(path, format, width, height, fit, ...)",
      documentation: "Embeds an image.",
      parameters: [
        { label: "path: str", documentation: "The image file path." },
        { label: "width, height: length", documentation: "Display size." },
        { label: "fit: str", documentation: "`contain`, `cover` or `stretch`." },
        { label: "...", documentation: "Further named arguments." },
      ],
    },
    figure: {
      label: "figure(body, caption, supplement, kind, gap, ...)",
      documentation: "A figure with an optional caption.",
      parameters: [
        { label: "body: content", documentation: "The figure content." },
        { label: "caption: content", documentation: "The caption." },
        { label: "supplement: content", documentation: "Numbering prefix (defaults to kind)." },
        { label: "kind: str | auto", documentation: "The figure kind." },
        { label: "...", documentation: "Further named arguments." },
      ],
    },
    align: {
      label: "align(alignment, ...)",
      documentation: "Aligns content.",
      parameters: [
        {
          label: "alignment: str | function",
          documentation: "`left`, `center`, `right`, `top`, `horizon`, ...",
        },
        { label: "...", documentation: "The content to align." },
      ],
    },
    "math.eq": {
      label: "math.eq(body, block, numbering, supplement, ...)",
      documentation: "An equation.",
      parameters: [
        { label: "body: content", documentation: "The equation content." },
        { label: "block: bool", documentation: "Whether to display it as a block." },
        { label: "numbering: none | str | function", documentation: "Equation numbering." },
        { label: "...", documentation: "Further named arguments." },
      ],
    },
    "math.frac": {
      label: "math.frac(num, denom)",
      documentation: "A fraction.",
      parameters: [
        { label: "num", documentation: "The numerator." },
        { label: "denom", documentation: "The denominator." },
      ],
    },
    "math.attach": {
      label: "math.attach(base, t, b, tl, tr, bl, br)",
      documentation: "Attachments.",
      parameters: [
        { label: "base", documentation: "The base." },
        { label: "t, b", documentation: "Top / bottom attachments." },
        { label: "tl, tr, bl, br", documentation: "Corner attachments." },
      ],
    },
    link: {
      label: "link(dest, body)",
      documentation: "A hyperlink.",
      parameters: [
        { label: "dest: str | label", documentation: "The link target." },
        { label: "body: content", documentation: "The link text." },
      ],
    },
    rect: {
      label: "rect(width, height, fill, stroke, radius, inset, ...)",
      documentation: "A rectangle.",
      parameters: [
        { label: "width, height: auto | relative | fraction", documentation: "The rectangle size." },
        { label: "fill: none | color | gradient | tiling", documentation: "The fill." },
        { label: "stroke: none | length | stroke", documentation: "The border." },
        { label: "radius: length | dictionary", documentation: "Corner radius." },
        { label: "inset: length | dictionary", documentation: "Inner padding." },
        { label: "...", documentation: "Further named arguments." },
      ],
    },
    circle: {
      label: "circle(radius, width, height, fill, stroke, ...)",
      documentation: "A circle (or ellipse).",
      parameters: [
        { label: "radius: length", documentation: "The circle radius." },
        { label: "width, height: auto | relative", documentation: "An elliptical size." },
        { label: "fill: none | color", documentation: "The fill." },
        { label: "stroke: none | stroke", documentation: "The border." },
        { label: "...", documentation: "Further named arguments." },
      ],
    },
    block: {
      label: "block(width, height, fill, stroke, inset, radius, breakable, ...)",
      documentation: "A layout container.",
      parameters: [
        { label: "width, height: auto | relative | fraction", documentation: "The block size." },
        { label: "fill: none | color", documentation: "The background." },
        { label: "inset: length | dictionary", documentation: "Inner padding." },
        { label: "breakable: bool", documentation: "Whether it can span pages." },
        { label: "...", documentation: "Further named arguments." },
      ],
    },
    box: {
      label: "box(width, height, fill, stroke, inset, radius, clip, ...)",
      documentation: "An inline container.",
      parameters: [
        { label: "width, height: auto | relative | fraction", documentation: "The box size." },
        { label: "fill: none | color", documentation: "The background." },
        { label: "clip: bool", documentation: "Whether to clip overflow." },
        { label: "...", documentation: "Further named arguments." },
      ],
    },
    footnote: {
      label: "footnote(body, numbering, ...)",
      documentation: "A footnote.",
      parameters: [
        { label: "body: content", documentation: "The footnote text." },
        { label: "numbering: str | function", documentation: "The numbering." },
        { label: "...", documentation: "Further named arguments." },
      ],
    },
  };

  monaco.languages.registerSignatureHelpProvider(LANG_ID, {
    signatureHelpTriggerCharacters: ["(", ","],
    signatureHelpRetriggerCharacters: [","],
    provideSignatureHelp: function (model, position) {
      const textUntil = model.getValueInRange({
        startLineNumber: position.lineNumber,
        startColumn: 1,
        endLineNumber: position.lineNumber,
        endColumn: position.column,
      });

      if (!/\([^()]*$/.test(textUntil)) return null;

      const before = textUntil.substring(0, textUntil.lastIndexOf("("));
      const match = before.match(/([A-Za-z_][\w-]*(?:\.[A-Za-z_][\w-]*)*)\s*$/);
      if (!match) return null;

      const info = signatureHelp[match[1]];
      if (!info) return null;

      const afterParen = textUntil.substring(textUntil.lastIndexOf("(") + 1);
      let depth = 0;
      let commaCount = 0;
      for (const ch of afterParen) {
        if (ch === "(") depth++;
        else if (ch === ")") depth--;
        else if (ch === "," && depth === 0) commaCount++;
      }

      return {
        value: {
          signatures: [
            {
              label: info.label,
              documentation: info.documentation,
              parameters: info.parameters.map((p) => ({
                label: p.label,
                documentation: p.documentation,
              })),
            },
          ],
          activeSignature: 0,
          activeParameter: Math.min(
            commaCount,
            Math.max(info.parameters.length - 1, 0),
          ),
        },
        dispose: () => {},
      };
    },
  });

  // ────────────────────────────────────────────────────────────────────
  //  15. FOLDING RANGE PROVIDER
  // ────────────────────────────────────────────────────────────────────
  monaco.languages.registerFoldingRangeProvider(LANG_ID, {
    provideFoldingRanges: function (model) {
      const lines = model.getLinesContent();
      const ranges: Monaco.languages.FoldingRange[] = [];

      // Fold headings until the next heading of the same or a higher level.
      const headings: { line: number; level: number }[] = [];
      for (let i = 0; i < lines.length; i++) {
        const m = lines[i].match(headingPattern);
        if (m) headings.push({ line: i, level: m[1].length });
      }
      for (let h = 0; h < headings.length; h++) {
        const current = headings[h];
        let end = lines.length - 1;
        for (let n = h + 1; n < headings.length; n++) {
          if (headings[n].level <= current.level) {
            end = headings[n].line - 1;
            break;
          }
        }
        if (end > current.line) {
          ranges.push({
            start: current.line + 1,
            end: end + 1,
            kind: monaco.languages.FoldingRangeKind.Region,
          });
        }
      }

      // Bracket- and comment-delimited folds. A small scanner tracks whether
      // we are inside a string, raw block or comment so brackets in those are
      // not counted as code structure.
      type Delimiter = { char: string; line: number };
      const openers: Record<string, string> = { "(": ")", "[": "]", "{": "}" };
      const stack: Delimiter[] = [];
      let inBlockComment = -1;
      let inRawBlock = false;

      const fold = (startLine: number, endLine: number, kind: number) => {
        if (endLine > startLine) {
          ranges.push({ start: startLine + 1, end: endLine + 1, kind });
        }
      };

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        if (inBlockComment >= 0) {
          if (line.includes("*/")) {
            fold(inBlockComment, i, monaco.languages.FoldingRangeKind.Comment);
            inBlockComment = -1;
          }
          continue;
        }
        if (inRawBlock) {
          if (line.includes("```")) inRawBlock = false;
          continue;
        }

        let j = 0;
        while (j < line.length) {
          const ch = line[j];

          if (ch === "/" && line[j + 1] === "/") break;
          if (ch === "/" && line[j + 1] === "*") {
            const close = line.indexOf("*/", j + 2);
            if (close < 0) {
              inBlockComment = i;
              break;
            }
            j = close + 2;
            continue;
          }
          if (ch === "`" && line.startsWith("```", j)) {
            if (line.indexOf("```", j + 3) < 0) inRawBlock = true;
            break;
          }
          if (ch === "`") {
            const close = line.indexOf("`", j + 1);
            j = close < 0 ? line.length : close + 1;
            continue;
          }
          if (ch === '"') {
            let k = j + 1;
            while (k < line.length && line[k] !== '"') {
              if (line[k] === "\\") k++;
              k++;
            }
            j = k + 1;
            continue;
          }

          if (openers[ch]) {
            stack.push({ char: ch, line: i });
          } else if (ch === ")" || ch === "]" || ch === "}") {
            for (let s = stack.length - 1; s >= 0; s--) {
              if (openers[stack[s].char] === ch) {
                const open = stack[s].line;
                stack.length = s;
                fold(open, i, monaco.languages.FoldingRangeKind.Region);
                break;
              }
            }
          }
          j++;
        }
      }

      if (inBlockComment >= 0) {
        fold(inBlockComment, lines.length - 1, monaco.languages.FoldingRangeKind.Comment);
      }

      // De-duplicate ranges (headings and brackets can coincide).
      const seen = new Set<string>();
      return ranges.filter((range) => {
        const key = range.start + ":" + range.end;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    },
  });
};
