import type * as Monaco from "monaco-editor";

/**
 * Self language support for Monaco Editor.
 *
 * Self is a prototype-based, Smalltalk-flavoured language:
 *   - `"..."` is a comment, `'...'` a string literal
 *   - `(| slot. slot |)` is an object literal and `[ ... ]` a block
 *   - messages are unary (`obj printLine`), binary (`1 + 2`) or keyword
 *     (`at: 1 Put: 2`), and slot declarations use `=` / `<-` / `*`
 *
 * Only standard token types are emitted so the support works with any theme.
 */
export default (monaco: typeof Monaco) => {
  const LANG = "self";

  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  // ──────────────────────────────────────────
  // 1. LANGUAGE KNOWLEDGE
  // ──────────────────────────────────────────

  const SPECIAL: Record<string, string> = {
    self: "The receiver of the current message.",
    nil: "The unique undefined object. `nil` is falsy; test it with `ifNil:` / `ifNotNil:`.",
    true: "The boolean true object. Responds to `ifTrue:False:` and the boolean operators.",
    false: "The boolean false object. Responds to `ifTrue:False:` and the boolean operators.",
    resend:
      "Resends the currently executing message to the receiver's parent slot — the Self equivalent of `super`.",
    thisContext: "The activation context of the currently executing method or block.",
  };

  const SPECIAL_NAMES = Object.keys(SPECIAL);

  const PROTO_DOCS: Record<string, string> = {
    lobby:
      "The root namespace object of a Self world. Top-level expressions are evaluated in the context of the lobby.",
    globals: "The object holding the global names of the running Self world.",
    Object:
      "The root prototype. Provides slot manipulation, cloning, printing, identity comparison and message sending.",
    traits:
      "A namespace of reusable traits objects (clonable, ordered, sequence, ...) that can be used as parent slots.",
    clonable: "A trait providing `clone` and `copy` for prototype-based instantiation.",
    vector: "A fixed-size, indexable collection of arbitrary objects.",
    list: "A growable, ordered collection of objects supporting `add:`, `remove:` and indexed access.",
    set: "An unordered collection that contains each element at most once.",
    dictionary: "A mapping from keys to values with `at:` and `at:Put:`.",
    byteVector: "A fixed-size, indexable collection of bytes.",
    sequence: "A collection of characters (strings are sequences).",
    number: "The common parent of the numeric prototypes.",
    integer: "An arbitrary-precision integer.",
    float: "A double-precision floating-point number.",
    block: "A closure: a method-like object that can be evaluated with `value` and `value:`.",
    mirror: "Introspection objects that read and modify other objects' slots.",
    error: "The prototype of error objects returned by failing primitives.",
    message: "A reified message send.",
    point: "A pair of coordinates created with the `@` operator.",
    time: "A point on the wall clock.",
    date: "A calendar date.",
    duration: "A span of time.",
    file: "A handle to a file on disk.",
    process: "A lightweight Self process (a scheduled activation stack).",
    scheduler: "The scheduler that runs Self processes.",
  };

  const PROTO_NAMES = Object.keys(PROTO_DOCS);

  type Doc = { sig?: string; doc: string; params?: string[] };

  const METHOD_DOCS: Record<string, Doc> = {
    // ── Object ──
    "==": { sig: "a == b", doc: "Identity: true when both sides are the same object." },
    "!=": { sig: "a != b", doc: "Not identical: true when the sides are different objects." },
    "~=": { sig: "a ~= b", doc: "Value inequality (the negation of `=`)." },
    clone: {
      sig: "object clone",
      doc: "Returns a new object whose parent is the receiver. The preferred way to instantiate a prototype.",
    },
    copy: {
      sig: "object copy",
      doc: "Returns a copy of the receiver. For prototypes it is equivalent to `clone`.",
    },
    print: { sig: "object print", doc: "Writes the receiver's string representation to the transcript." },
    printString: {
      sig: "object printString",
      doc: "Returns the receiver's string representation.",
    },
    printLine: { sig: "object printLine", doc: "Writes the receiver's string representation followed by a newline." },
    inspect: { sig: "object inspect", doc: "Opens an outliner on the receiver (in the graphical Self environment)." },
    isNil: { sig: "object isNil", doc: "True when the receiver is `nil`." },
    notNil: { sig: "object notNil", doc: "True when the receiver is not `nil`." },
    ifNil: {
      sig: "object ifNil: [ ... ]",
      doc: "Evaluates the block when the receiver is `nil`.",
      params: ["block"],
    },
    ifNotNil: {
      sig: "object ifNotNil: [ ... ]",
      doc: "Evaluates the block when the receiver is not `nil`.",
      params: ["block"],
    },
    "respondsTo:": {
      sig: "object respondsTo: selector",
      doc: "True when the receiver can respond to the given message selector.",
      params: ["selector"],
    },
    "hasSlot:": {
      sig: "object hasSlot: name",
      doc: "True when the receiver has a slot with the given name.",
      params: ["name"],
    },
    "getSlot:": {
      sig: "object getSlot: name",
      doc: "Returns the value of the named slot without activating it.",
      params: ["name"],
    },
    "setSlot:": {
      sig: "object setSlot: name With: value",
      doc: "Sets the named slot to a value (adding it when absent).",
      params: ["name", "value"],
    },
    "addSlot:": {
      sig: "object addSlot: slotDescriptor",
      doc: "Adds a new slot, described by a mirror slot descriptor.",
      params: ["slotDescriptor"],
    },
    "removeSlot:": {
      sig: "object removeSlot: name",
      doc: "Removes the named slot from the receiver.",
      params: ["name"],
    },
    slotNames: { sig: "object slotNames", doc: "Returns a vector of the receiver's slot names." },
    "isKindOf:": {
      sig: "object isKindOf: proto",
      doc: "True when the receiver or one of its ancestors is the given prototype.",
      params: ["proto"],
    },
    "do:": {
      sig: "object do: [| :each | ... ]",
      doc: "Evaluates the block for the receiver (or for each element of a collection).",
      params: ["block"],
    },

    // ── Block ──
    value: { sig: "block value", doc: "Evaluates the block with no arguments and returns its result." },
    "value:": {
      sig: "block value: arg",
      doc: "Evaluates the block with one argument.",
      params: ["arg"],
    },
    "value:With:": {
      sig: "block value: a With: b",
      doc: "Evaluates the block with two arguments.",
      params: ["a", "b"],
    },
    "value:With:With:": {
      sig: "block value: a With: b With: c",
      doc: "Evaluates the block with three arguments.",
      params: ["a", "b", "c"],
    },
    "whileTrue:": {
      sig: "block whileTrue: body",
      doc: "Repeats `body` while the receiver evaluates to `true`.",
      params: ["body"],
    },
    "whileFalse:": {
      sig: "block whileFalse: body",
      doc: "Repeats `body` while the receiver evaluates to `false`.",
      params: ["body"],
    },
    loop: { sig: "block loop", doc: "Evaluates the block forever (until a non-local return)." },
    "collect:": {
      sig: "collection collect: [| :each | ... ]",
      doc: "Returns a new collection of the results of applying the block to each element.",
      params: ["block"],
    },
    "select:": {
      sig: "collection select: [| :each | ... ]",
      doc: "Returns a new collection of the elements for which the block is true.",
      params: ["block"],
    },
    "reject:": {
      sig: "collection reject: [| :each | ... ]",
      doc: "Returns a new collection of the elements for which the block is false.",
      params: ["block"],
    },
    "detect:": {
      sig: "collection detect: [| :each | ... ]",
      doc: "Returns the first element for which the block is true.",
      params: ["block"],
    },
    "inject:Into:": {
      sig: "collection inject: initial Into: [| :acc :each | ... ]",
      doc: "Folds the collection left to right, threading an accumulator.",
      params: ["initial", "block"],
    },

    // ── Boolean ──
    "ifTrue:": {
      sig: "condition ifTrue: [ ... ]",
      doc: "Evaluates the block when the receiver is `true`.",
      params: ["block"],
    },
    "ifFalse:": {
      sig: "condition ifFalse: [ ... ]",
      doc: "Evaluates the block when the receiver is `false`.",
      params: ["block"],
    },
    "ifTrue:False:": {
      sig: "condition ifTrue: trueBlock False: falseBlock",
      doc: "Evaluates `trueBlock` when the receiver is `true`, otherwise `falseBlock`.",
      params: ["trueBlock", "falseBlock"],
    },
    "ifFalse:True:": {
      sig: "condition ifFalse: falseBlock True: trueBlock",
      doc: "Evaluates `falseBlock` when the receiver is `false`, otherwise `trueBlock`.",
      params: ["falseBlock", "trueBlock"],
    },
    "&&": { sig: "a && b", doc: "Short-circuiting logical AND on booleans." },
    "||": { sig: "a || b", doc: "Short-circuiting logical OR on booleans." },
    "^^": { sig: "a ^^ b", doc: "Logical exclusive OR on booleans." },
    not: { sig: "boolean not", doc: "Logical negation." },
    "and:": {
      sig: "boolean and: block",
      doc: "Evaluates `block` and returns the logical AND (the block is not evaluated for `false`).",
      params: ["block"],
    },
    "or:": {
      sig: "boolean or: block",
      doc: "Evaluates `block` and returns the logical OR (the block is not evaluated for `true`).",
      params: ["block"],
    },

    // ── Numbers ──
    "+": { sig: "a + b", doc: "Addition (also concatenates sequences).", params: ["b"] },
    "-": { sig: "a - b", doc: "Subtraction.", params: ["b"] },
    "*": { sig: "a * b", doc: "Multiplication.", params: ["b"] },
    "/": { sig: "a / b", doc: "Division.", params: ["b"] },
    "//": { sig: "a // b", doc: "Integer (floor) division.", params: ["b"] },
    "%": { sig: "a % b", doc: "Modulo / remainder.", params: ["b"] },
    "**": { sig: "a ** b", doc: "Exponentiation.", params: ["b"] },
    "<": { sig: "a < b", doc: "Less-than comparison.", params: ["b"] },
    ">": { sig: "a > b", doc: "Greater-than comparison.", params: ["b"] },
    "<=": { sig: "a <= b", doc: "Less-than-or-equal comparison.", params: ["b"] },
    ">=": { sig: "a >= b", doc: "Greater-than-or-equal comparison.", params: ["b"] },
    abs: { sig: "number abs", doc: "Absolute value." },
    negate: { sig: "number negate", doc: "Additive inverse." },
    succ: { sig: "number succ", doc: "The successor (receiver + 1)." },
    pred: { sig: "number pred", doc: "The predecessor (receiver - 1)." },
    squared: { sig: "number squared", doc: "The receiver multiplied by itself." },
    sqrt: { sig: "number sqrt", doc: "Square root." },
    "min:": { sig: "number min: other", doc: "The lesser of the receiver and `other`.", params: ["other"] },
    "max:": { sig: "number max: other", doc: "The greater of the receiver and `other`.", params: ["other"] },
    to: { sig: "from to: stop", doc: "Returns an interval from the receiver to `stop`.", params: ["stop"] },
    "to:Do:": {
      sig: "from to: stop Do: [| :i | ... ]",
      doc: "Evaluates the block for each integer from the receiver through `stop`.",
      params: ["stop", "block"],
    },
    "to:By:Do:": {
      sig: "from to: stop By: step Do: [| :i | ... ]",
      doc: "Evaluates the block for each integer from the receiver through `stop`, stepping by `step`.",
      params: ["stop", "step", "block"],
    },
    asInteger: { sig: "number asInteger", doc: "Converts the receiver to an integer (truncating)." },
    asFloat: { sig: "number asFloat", doc: "Converts the receiver to a floating-point number." },
    floor: { sig: "number floor", doc: "Largest integer not greater than the receiver." },
    ceiling: { sig: "number ceiling", doc: "Smallest integer not less than the receiver." },
    round: { sig: "number round", doc: "Rounds the receiver to the nearest integer." },
    sin: { sig: "number sin", doc: "Sine (radians)." },
    cos: { sig: "number cos", doc: "Cosine (radians)." },
    ln: { sig: "number ln", doc: "Natural logarithm." },
    exp: { sig: "number exp", doc: "e raised to the receiver." },

    // ── Sequences / strings ──
    ",": { sig: "a , b", doc: "Concatenates sequences (strings).", params: ["b"] },
    size: { sig: "collection size", doc: "The number of elements in the receiver." },
    "at:": { sig: "collection at: index", doc: "Returns the element at `index`.", params: ["index"] },
    "at:Put:": {
      sig: "collection at: index Put: value",
      doc: "Stores `value` at `index` and returns it.",
      params: ["index", "value"],
    },
    first: { sig: "collection first", doc: "The first element of the receiver." },
    last: { sig: "collection last", doc: "The last element of the receiver." },
    isEmpty: { sig: "collection isEmpty", doc: "True when the receiver contains no elements." },
    "includes:": {
      sig: "collection includes: value",
      doc: "True when the collection contains the value.",
      params: ["value"],
    },
    "upTo:": {
      sig: "sequence upTo: character",
      doc: "Returns the prefix of the receiver up to (but not including) the character.",
      params: ["character"],
    },
    asNumber: { sig: "sequence asNumber", doc: "Parses the receiver as a number." },
    "isPrefixOf:": {
      sig: "sequence isPrefixOf: other",
      doc: "True when the receiver is a prefix of `other`.",
      params: ["other"],
    },

    // ── Collections ──
    "copySize:": {
      sig: "proto copySize: n",
      doc: "Returns a copy of the collection with `n` elements.",
      params: ["n"],
    },
    "add:": { sig: "collection add: value", doc: "Adds a value to the collection.", params: ["value"] },
    "addLast:": { sig: "list addLast: value", doc: "Appends a value to a list.", params: ["value"] },
    "addFirst:": { sig: "list addFirst: value", doc: "Prepends a value to a list.", params: ["value"] },
    "remove:": { sig: "collection remove: value", doc: "Removes values equal to the argument.", params: ["value"] },
    removeFirst: { sig: "list removeFirst", doc: "Removes and returns the first element." },
    removeLast: { sig: "list removeLast", doc: "Removes and returns the last element." },
    removeAll: { sig: "collection removeAll", doc: "Removes every element from the receiver." },
    "removeKey:": {
      sig: "dictionary removeKey: key",
      doc: "Removes the mapping for `key`.",
      params: ["key"],
    },
    "includesKey:": {
      sig: "dictionary includesKey: key",
      doc: "True when the dictionary has an entry for `key`.",
      params: ["key"],
    },
    keys: { sig: "dictionary keys", doc: "Returns the dictionary's keys." },
    values: { sig: "dictionary values", doc: "Returns the dictionary's values." },
    sort: { sig: "collection sort", doc: "Returns a sorted copy of the receiver." },
    copyFrom: { sig: "vector copyFrom: collection", doc: "Returns a vector holding the collection's elements." },

    // ── Point ──
    "@": { sig: "x @ y", doc: "Creates a point from two coordinates.", params: ["y"] },
    x: { sig: "point x", doc: "The x coordinate of a point." },
    y: { sig: "point y", doc: "The y coordinate of a point." },
  };

  const DIRECTIVE_DOCS: Record<string, string> = {
    _AddSlots: "Adds the slots of the argument object literal to the current object.",
    _AddSlotsIfAbsent: "Adds slots to the current object only when they are not already present.",
    _Define: "Creates (or replaces) a slot in the current object with the argument's slot.",
    _RunScript: "Marks the file as a script and evaluates it in the global context.",
    _Primitive: "Declares that a method is implemented by a named VM primitive.",
    _Pragma: "Attaches a compiler pragma to a method.",
    _Quit: "Terminates the Self world.",
    _Error: "Raises an error with the argument as its message.",
    _Warning: "Emits a warning with the argument as its message.",
    _Print: "Writes the argument's string representation to standard output.",
  };

  const SNIPPETS: { label: string; detail: string; insert: string }[] = [
    { label: "object", detail: "Object literal", insert: "(|\n\t${1:slot}.\n\t${0}\n|)" },
    { label: "object-typed", detail: "Object literal with a parent", insert: "(|\n\tparent* = ${1:traits clonable}.\n\t${0}\n|)" },
    { label: "method", detail: "Method", insert: "${1:name} = (\n\t${0}\n)" },
    { label: "method-arg", detail: "Method with an argument", insert: "${1:name}: ${2:arg} = (\n\t${0}\n)" },
    { label: "method-args", detail: "Method with keyword arguments", insert: "${1:name}: ${2:arg1} ${3:Other}: ${4:arg2} = (\n\t${0}\n)" },
    { label: "slot", detail: "Data slot", insert: "${1:name} <- ${0:value}." },
    { label: "constant", detail: "Constant slot", insert: "${1:name} = ${0:value}." },
    { label: "parent", detail: "Parent slot", insert: "parent* = ${0:proto}." },
    { label: "block", detail: "Block", insert: "[${0}]" },
    { label: "block-args", detail: "Block with arguments", insert: "[| :${1:each} | ${0}]" },
    { label: "block-args2", detail: "Block with two arguments", insert: "[| :${1:a}. :${2:b} | ${0}]" },
    { label: "if", detail: "Conditional send", insert: "${1:condition} ifTrue: [${2}] False: [${0}]" },
    { label: "ifTrue", detail: "ifTrue send", insert: "${1:condition} ifTrue: [${0}]" },
    { label: "ifFalse", detail: "ifFalse send", insert: "${1:condition} ifFalse: [${0}]" },
    { label: "whileTrue", detail: "whileTrue loop", insert: "[${1:condition}] whileTrue: [${0}]" },
    { label: "toDo", detail: "Numeric loop", insert: "${1:1} to: ${2:10} Do: [| :${3:i} | ${0}]" },
    { label: "do", detail: "Iterate a collection", insert: "${1:collection} do: [| :${2:each} | ${0}]" },
    { label: "collect", detail: "Map a collection", insert: "${1:collection} collect: [| :${2:each} | ${0}]" },
    { label: "select", detail: "Filter a collection", insert: "${1:collection} select: [| :${2:each} | ${0}]" },
    { label: "inject", detail: "Fold a collection", insert: "${1:collection} inject: ${2:0} Into: [| :acc :each | ${0}]" },
    { label: "return", detail: "Non-local return", insert: "^ ${0}" },
    { label: "resend", detail: "Resend to parent", insert: "resend" },
    { label: "printLine", detail: "Print a line", insert: "${1:value} printLine" },
    { label: "clone", detail: "Clone a prototype", insert: "${1:proto} clone" },
    { label: "addslots", detail: "Add global slots", insert: "_AddSlots: (|\n\t${0}\n|)." },
    { label: "runscript", detail: "RunScript directive", insert: "_RunScript" },
  ];

  // ──────────────────────────────────────────
  // 2. REGISTER LANGUAGE
  // ──────────────────────────────────────────
  monaco.languages.register({
    id: LANG,
    extensions: [".self"],
    aliases: ["Self", "self"],
    mimetypes: ["text/x-self"],
  });

  // ──────────────────────────────────────────
  // 3. MONARCH SYNTAX HIGHLIGHTING
  // ──────────────────────────────────────────
  monaco.languages.setMonarchTokensProvider(LANG, {
    defaultToken: "",
    tokenPostfix: ".self",

    special: SPECIAL_NAMES,
    prototypes: PROTO_NAMES,

    operators: [
      "<-",
      "->",
      "==",
      "!=",
      "~=",
      "<=",
      ">=",
      "&&",
      "||",
      "^^",
      "**",
      "//",
      "@@",
      "+",
      "-",
      "*",
      "/",
      "\\",
      "%",
      "^",
      "&",
      "|",
      "~",
      "<",
      ">",
      "=",
      "!",
      "@",
      ",",
      "?",
    ],

    symbols: /[-+*\/\\~<>=!@%^&|,?]+/,

    tokenizer: {
      root: [
        // Comments are double-quoted and may span lines.
        [/"/, "comment", "@comment"],

        // Strings are single-quoted; a doubled quote is an escaped quote.
        [/'/, "string", "@string"],

        // VM directives such as _AddSlots: and _RunScript.
        [/_([A-Z]|[a-z])\w*:?/, "keyword"],

        // Numbers: radix (16rFF), float (1.5, 1e10), integer.
        [/\d+[rR][0-9A-Za-z]+/, "number.hex"],
        [/\d+\.\d+(?:[eE][+-]?\d+)?/, "number.float"],
        [/\d+[eE][+-]?\d+/, "number.float"],
        [/\d+/, "number"],

        // Object-literal delimiters (| ... |).
        [/\(\||\|\)/, "@brackets"],

        // A block argument header: [| :a. :b |
        [/\[\|/, "delimiter", "@blockArgs"],

        // Keyword selectors (identifiers immediately followed by a colon).
        [/[A-Za-z_]\w*:/, "keyword"],

        // Identifiers, special objects and well-known prototypes.
        [
          /[A-Za-z_]\w*/,
          {
            cases: {
              "@special": "variable.predefined",
              "@prototypes": "type",
              "@default": "identifier",
            },
          },
        ],

        // Brackets, punctuation and operators.
        [/[()[\]{}]/, "@brackets"],
        [/[.;]/, "delimiter"],
        [
          /@symbols/,
          {
            cases: {
              "@operators": "operator",
              "@default": "delimiter",
            },
          },
        ],

        [/[ \t\r\n]+/, "white"],
      ],

      blockArgs: [
        [/\|/, "delimiter", "@pop"],
        [/:[A-Za-z_]\w*/, "variable.parameter"],
        [/[.;,]/, "delimiter"],
        [/[ \t\r\n]+/, "white"],
        [/[^|:.;,\s]+/, "identifier"],
      ],

      comment: [
        [/[^"]+/, "comment"],
        [/"/, "comment", "@pop"],
      ],

      string: [
        [/''/, "string.escape"],
        [/\\./, "string.escape"],
        [/[^'\\]+/, "string"],
        [/'/, "string", "@pop"],
      ],
    },
  } as any);

  // ──────────────────────────────────────────
  // 4. LANGUAGE CONFIGURATION
  // ──────────────────────────────────────────
  monaco.languages.setLanguageConfiguration(LANG, {
    comments: {
      blockComment: ['"', '"'],
    },
    brackets: [
      ["(", ")"],
      ["[", "]"],
      ["(|", "|)"],
    ],
    autoClosingPairs: [
      { open: "(", close: ")" },
      { open: "[", close: "]" },
      { open: "'", close: "'", notIn: ["string", "comment"] },
    ],
    surroundingPairs: [
      { open: "(", close: ")" },
      { open: "[", close: "]" },
      { open: "'", close: "'" },
    ],
    indentationRules: {
      increaseIndentPattern: /(\[\||\(\||[\[(])\s*$/,
      decreaseIndentPattern: /^\s*(\|\)|\]|\))/,
    },
    onEnterRules: [
      {
        beforeText: /(\[\||\(\||[\[(])\s*$/,
        action: { indentAction: monaco.languages.IndentAction.Indent },
      },
    ],
    wordPattern: /[A-Za-z_]\w*/g,
  });

  // ──────────────────────────────────────────
  // 5. PARSING HELPERS
  // ──────────────────────────────────────────

  // Replace comment and string bodies with spaces (one space per character so
  // columns stay aligned) so structural scans ignore their contents.
  const blank = (lines: string[]): string[] => {
    let inComment = false;
    let inString = false;
    return lines.map((line) => {
      let out = "";
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (inComment) {
          out += " ";
          if (ch === '"') inComment = false;
        } else if (inString) {
          out += " ";
          if (ch === "\\") {
            if (i + 1 < line.length) {
              out += " ";
              i++;
            }
          } else if (ch === "'") {
            if (line[i + 1] === "'") {
              out += " ";
              i++;
            } else {
              inString = false;
            }
          }
        } else if (ch === '"') {
          out += " ";
          inComment = true;
        } else if (ch === "'") {
          out += " ";
          inString = true;
        } else {
          out += ch;
        }
      }
      return out;
    });
  };

  type SymKind = "method" | "slot" | "constant" | "parent" | "parameter";

  interface SelfSym {
    name: string;
    kind: SymKind;
    line: number;
    col: number;
    endCol: number;
    detail: string;
    doc?: string;
    selector?: string;
    parts?: string[];
    params?: string[];
  }

  // Locate the slot-definition operator: `<-` (data slot) or a bare `=`
  // (method or constant). `==`, `~=`, `<=`, `>=` and `!=` are comparisons.
  const findDefOperator = (
    code: string,
  ): { index: number; op: "<-" | "=" } | null => {
    for (let i = 0; i < code.length; i++) {
      if (code[i] === "<" && code[i + 1] === "-") return { index: i, op: "<-" };
      if (code[i] !== "=") continue;
      const prev = code[i - 1] ?? "";
      const next = code[i + 1] ?? "";
      if (next === "=" || prev === "=" || prev === "~" || prev === "<" || prev === ">" || prev === "!") {
        continue;
      }
      return { index: i, op: "=" };
    }
    return null;
  };

  const parseSymbols = (model: Monaco.editor.ITextModel): SelfSym[] => {
    const raw = model.getLinesContent();
    const code = blank(raw);
    const symbols: SelfSym[] = [];

    for (let i = 0; i < code.length; i++) {
      const lineCode = code[i];
      if (!lineCode || !lineCode.trim()) continue;
      const op = findDefOperator(lineCode);
      if (!op) continue;

      const prefix = lineCode.slice(0, op.index).trim();
      if (!prefix || prefix.startsWith("_")) continue;
      const rhs = lineCode.slice(op.index + op.op.length).trim();

      // Collect a preceding `"..."` comment as the slot's documentation.
      const docLines: string[] = [];
      for (let j = i - 1; j >= 0; j--) {
        const t = raw[j].trim();
        if (t === "") continue;
        if (t.startsWith('"')) {
          const body = t.replace(/^"+/, "").replace(/"+$/, "").trim();
          if (body) docLines.unshift(body);
        } else {
          break;
        }
      }
      const doc = docLines.join("\n") || undefined;

      // Parent slot: `parent* = traits clonable`.
      if (prefix.endsWith("*")) {
        const base = prefix.slice(0, -1).trim();
        const m = base.match(/([A-Za-z_]\w*)$/);
        if (!m) continue;
        const name = m[1];
        const col = lineCode.indexOf(name) + 1;
        symbols.push({
          name,
          kind: "parent",
          line: i + 1,
          col,
          endCol: col + name.length,
          detail: raw[i].trim(),
          doc,
        });
        continue;
      }

      // Keyword method: `x: aX Y: aY = ( ... )` -> selector `x:Y:`.
      if (prefix.includes(":")) {
        const parts: string[] = [];
        const params: string[] = [];
        const re = /([A-Za-z_]\w*)\s*:\s*([A-Za-z_]\w*)?/g;
        let m: RegExpExecArray | null;
        while ((m = re.exec(prefix)) !== null) {
          parts.push(m[1]);
          if (m[2]) params.push(m[2]);
        }
        if (parts.length === 0) continue;
        const selector = parts.map((p) => p + ":").join("");
        const col = lineCode.indexOf(parts[0]) + 1;
        symbols.push({
          name: selector,
          kind: "method",
          line: i + 1,
          col,
          endCol: col + parts[0].length + 1,
          detail: raw[i].trim(),
          doc,
          selector,
          parts,
          params,
        });
        continue;
      }

      // Unary slot: `<name> [*] (= | <-) <value>`.
      const um = prefix.match(/^([A-Za-z_]\w*)$/);
      if (!um) continue;
      const name = um[1];
      if (SPECIAL_NAMES.includes(name)) continue;

      const kind: SymKind =
        op.op === "<-"
          ? "slot"
          : rhs.startsWith("(")
            ? "method"
            : "constant";
      const col = lineCode.indexOf(name) + 1;
      symbols.push({
        name,
        kind,
        line: i + 1,
        col,
        endCol: col + name.length,
        detail: raw[i].trim(),
        doc,
      });
    }

    return symbols;
  };

  const symbolMatches = (sym: SelfSym, word: string) => {
    if (sym.name === word) return true;
    if (sym.parts && sym.parts.includes(word)) return true;
    return sym.name.replace(/:$/, "") === word;
  };

  const findSymbol = (model: Monaco.editor.ITextModel, word: string) =>
    parseSymbols(model).find((s) => symbolMatches(s, word));

  const findMethodDoc = (token: string): { key: string; doc: Doc } | null => {
    if (METHOD_DOCS[token]) return { key: token, doc: METHOD_DOCS[token] };
    const keyword = token + ":";
    if (METHOD_DOCS[keyword]) return { key: keyword, doc: METHOD_DOCS[keyword] };
    for (const [key, doc] of Object.entries(METHOD_DOCS)) {
      if (!key.endsWith(":")) continue;
      if (key.slice(0, -1).split(":").includes(token)) return { key, doc };
    }
    return null;
  };

  const codeOccurrences = (model: Monaco.editor.ITextModel, name: string) => {
    const code = blank(model.getLinesContent());
    const re = new RegExp("\\b" + esc(name) + "\\b", "g");
    const out: { line: number; startColumn: number; endColumn: number }[] = [];
    for (let i = 0; i < code.length; i++) {
      re.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = re.exec(code[i])) !== null) {
        out.push({
          line: i + 1,
          startColumn: m.index + 1,
          endColumn: m.index + 1 + name.length,
        });
      }
    }
    return out;
  };

  const selectorTemplate = (selector: string) => {
    if (!selector.includes(":")) return selector;
    let n = 0;
    return selector.replace(/[A-Za-z_]\w*:/g, (part) => {
      n++;
      return part.slice(0, -1) + ": ${" + n + "}";
    });
  };

  // ──────────────────────────────────────────
  // 6. COMPLETION PROVIDER
  // ──────────────────────────────────────────
  monaco.languages.registerCompletionItemProvider(LANG, {
    triggerCharacters: [":", "'"],
    provideCompletionItems(model, position) {
      const CIK = monaco.languages.CompletionItemKind;
      const InsertAsSnippet =
        monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet;

      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };

      const suggestions: Monaco.languages.CompletionItem[] = [];

      // Snippets.
      for (const s of SNIPPETS) {
        suggestions.push({
          label: s.label,
          kind: CIK.Snippet,
          detail: s.detail + " (snippet)",
          insertText: s.insert,
          insertTextRules: InsertAsSnippet,
          range,
          sortText: "0_" + s.label,
        });
      }

      // `self`, `nil`, booleans, ...
      for (const name of SPECIAL_NAMES) {
        suggestions.push({
          label: name,
          kind: CIK.Constant,
          detail: "special object",
          documentation: { value: SPECIAL[name] },
          insertText: name,
          range,
          sortText: "1_" + name,
        });
      }

      // Well-known prototypes.
      for (const name of PROTO_NAMES) {
        suggestions.push({
          label: name,
          kind: CIK.Class,
          detail: "prototype",
          documentation: { value: PROTO_DOCS[name] },
          insertText: name,
          range,
          sortText: "4_" + name,
        });
      }

      // Standard-library messages.
      for (const [selector, doc] of Object.entries(METHOD_DOCS)) {
        suggestions.push({
          label: selector,
          kind: CIK.Method,
          detail: doc.sig ?? selector,
          documentation: { value: doc.doc },
          insertText: selectorTemplate(selector),
          insertTextRules: selector.includes(":") ? InsertAsSnippet : undefined,
          range,
          sortText: "3_" + selector,
        });
      }

      // VM directives.
      for (const [name, doc] of Object.entries(DIRECTIVE_DOCS)) {
        suggestions.push({
          label: name,
          kind: CIK.Keyword,
          detail: "directive",
          documentation: { value: doc },
          insertText: name,
          range,
          sortText: "5_" + name,
        });
      }

      // File-defined slots.
      const seen = new Set<string>();
      for (const sym of parseSymbols(model)) {
        if (seen.has(sym.name)) continue;
        seen.add(sym.name);

        let kind: Monaco.languages.CompletionItemKind;
        switch (sym.kind) {
          case "method":
            kind = CIK.Method;
            break;
          case "constant":
            kind = CIK.Constant;
            break;
          case "parent":
            kind = CIK.Class;
            break;
          case "slot":
            kind = CIK.Field;
            break;
          default:
            kind = CIK.Variable;
        }

        const callable = sym.kind === "method" && sym.selector;
        suggestions.push({
          label: sym.name,
          kind,
          detail: `${sym.kind} (defined here)`,
          documentation: {
            value:
              "```self\n" +
              sym.detail +
              "\n```" +
              (sym.doc ? "\n" + sym.doc : "") +
              "\n\n_Defined at line " +
              sym.line +
              "_",
          },
          insertText: callable ? selectorTemplate(sym.selector!) : sym.name,
          insertTextRules: callable ? InsertAsSnippet : undefined,
          range,
          sortText: "1_" + sym.name,
        });
      }

      // Block parameters (`[| :each | ... ]`) in the document.
      const params = new Set<string>();
      for (const line of blank(model.getLinesContent())) {
        const re = /:([A-Za-z_]\w*)/g;
        let m: RegExpExecArray | null;
        while ((m = re.exec(line)) !== null) params.add(m[1]);
      }
      for (const name of params) {
        if (seen.has(name)) continue;
        suggestions.push({
          label: name,
          kind: CIK.Variable,
          detail: "block parameter",
          insertText: name,
          range,
          sortText: "1_" + name,
        });
      }

      return { suggestions };
    },
  });

  // ──────────────────────────────────────────
  // 7. HOVER PROVIDER
  // ──────────────────────────────────────────
  monaco.languages.registerHoverProvider(LANG, {
    provideHover(model, position) {
      const word = model.getWordAtPosition(position);
      if (!word) return null;

      const token = word.word;
      const range = new monaco.Range(
        position.lineNumber,
        word.startColumn,
        position.lineNumber,
        word.endColumn,
      );

      const sym = findSymbol(model, token);
      if (sym) {
        const contents: Monaco.IMarkdownString[] = [
          { value: "```self\n" + sym.detail + "\n```" },
        ];
        if (sym.doc) contents.push({ value: sym.doc });
        contents.push({
          value:
            "_" +
            (sym.kind === "method"
              ? sym.selector
                ? "method " + sym.selector
                : "method"
              : sym.kind) +
            " · line " +
            sym.line +
            "_",
        });
        return { range, contents };
      }

      if (SPECIAL[token]) {
        return {
          range,
          contents: [
            { value: "```self\n" + token + "\n```" },
            { value: SPECIAL[token] },
          ],
        };
      }

      if (PROTO_DOCS[token]) {
        return {
          range,
          contents: [
            { value: "```self\n" + token + "\n```" },
            { value: PROTO_DOCS[token] },
            { value: "_prototype_" },
          ],
        };
      }

      if (DIRECTIVE_DOCS[token]) {
        return {
          range,
          contents: [
            { value: "```self\n" + token + "\n```" },
            { value: DIRECTIVE_DOCS[token] },
            { value: "_VM directive_" },
          ],
        };
      }

      const method = findMethodDoc(token);
      if (method) {
        return {
          range,
          contents: [
            { value: "```self\n" + (method.doc.sig ?? method.key) + "\n```" },
            { value: method.doc.doc },
            { value: "_standard library_" },
          ],
        };
      }

      return null;
    },
  });

  // ──────────────────────────────────────────
  // 8. DEFINITION PROVIDER
  // ──────────────────────────────────────────
  monaco.languages.registerDefinitionProvider(LANG, {
    provideDefinition(model, position) {
      const word = model.getWordAtPosition(position);
      if (!word) return null;
      const sym = findSymbol(model, word.word);
      if (!sym) return null;
      return {
        uri: model.uri,
        range: new monaco.Range(sym.line, sym.col, sym.line, sym.endCol),
      };
    },
  });

  // ──────────────────────────────────────────
  // 9. SIGNATURE HELP PROVIDER
  // ──────────────────────────────────────────
  // Selector parts of the keyword send enclosing the cursor. Nested balanced
  // groups are ignored so an inner argument list cannot contribute keywords.
  const selectorPartsBefore = (before: string): string[] => {
    const opens: number[] = [];
    const pairs: { start: number; end: number }[] = [];
    for (let i = 0; i < before.length; i++) {
      const ch = before[i];
      if (ch === "(" || ch === "[") opens.push(i);
      else if (ch === ")" || ch === "]") {
        const start = opens.pop();
        if (start !== undefined) pairs.push({ start, end: i + 1 });
      }
    }

    const end = before.length;
    let lower = -1;
    for (const p of pairs) {
      if (p.start < end && end < p.end) lower = Math.max(lower, p.start + 1);
    }
    for (const start of opens) {
      if (start < end) lower = Math.max(lower, start + 1);
    }
    if (lower < 0) {
      lower = Math.max(before.lastIndexOf("."), before.lastIndexOf("^")) + 1;
    }

    // Blank nested balanced groups within the selected region.
    const chars = before.slice(lower, end).split("");
    const stack: number[] = [];
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (ch === "(" || ch === "[") stack.push(i);
      else if (ch === ")" || ch === "]") {
        const start = stack.pop();
        if (start !== undefined) {
          for (let k = start; k <= i; k++) chars[k] = " ";
        }
      }
    }

    const parts: string[] = [];
    const re = /([A-Za-z_]\w*)\s*:/g;
    let m: RegExpExecArray | null;
    const text = chars.join("");
    while ((m = re.exec(text)) !== null) parts.push(m[1]);
    return parts;
  };

  monaco.languages.registerSignatureHelpProvider(LANG, {
    signatureHelpTriggerCharacters: [":", "("],
    provideSignatureHelp(model, position) {
      const line = blank([model.getLineContent(position.lineNumber)])[0];
      const before = line.slice(0, position.column - 1);

      const parts = selectorPartsBefore(before);
      if (parts.length === 0) return null;

      const selector = parts.map((p) => p + ":").join("");
      const activeParameter = parts.length - 1;

      const build = (
        label: string,
        params: string[],
        documentation: string,
      ) => ({
        value: {
          signatures: [
            {
              label,
              documentation,
              parameters: params.map((p) => ({ label: p })),
            },
          ],
          activeSignature: 0,
          activeParameter: Math.min(
            Math.max(activeParameter, 0),
            Math.max(0, params.length - 1),
          ),
        },
        dispose() {},
      });

      // File-defined method taking precedence over the standard library.
      const sym = parseSymbols(model).find(
        (s) => s.kind === "method" && s.selector === selector,
      );
      if (sym) {
        const params = sym.params ?? [];
        return build(
          sym.selector + "  " + params.join(" "),
          params,
          sym.doc || `Defined at line ${sym.line}`,
        );
      }

      const doc = METHOD_DOCS[selector];
      if (doc) {
        const params = doc.params ?? [];
        return build(doc.sig ?? selector, params, doc.doc);
      }

      return null;
    },
  });

  // ──────────────────────────────────────────
  // 10. DOCUMENT SYMBOL PROVIDER (OUTLINE)
  // ──────────────────────────────────────────
  monaco.languages.registerDocumentSymbolProvider(LANG, {
    provideDocumentSymbols(model) {
      const SK = monaco.languages.SymbolKind;
      return parseSymbols(model).map((sym) => {
        let kind: Monaco.languages.SymbolKind;
        switch (sym.kind) {
          case "method":
            kind = SK.Method;
            break;
          case "constant":
            kind = SK.Constant;
            break;
          case "parent":
            kind = SK.Class;
            break;
          case "slot":
            kind = SK.Field;
            break;
          default:
            kind = SK.Variable;
        }
        return {
          name: sym.name,
          detail: sym.kind,
          kind,
          range: {
            startLineNumber: sym.line,
            startColumn: 1,
            endLineNumber: sym.line,
            endColumn: Math.max(1, model.getLineLength(sym.line) + 1),
          },
          selectionRange: {
            startLineNumber: sym.line,
            startColumn: sym.col,
            endLineNumber: sym.line,
            endColumn: sym.endCol,
          },
        };
      });
    },
  });

  // ──────────────────────────────────────────
  // 11. FOLDING RANGE PROVIDER
  // ──────────────────────────────────────────
  monaco.languages.registerFoldingRangeProvider(LANG, {
    provideFoldingRanges(model) {
      const raw = model.getLinesContent();
      const code = blank(raw);
      const ranges: Monaco.languages.FoldingRange[] = [];
      const stack: { line: number }[] = [];

      for (let i = 0; i < code.length; i++) {
        const line = code[i];
        for (let c = 0; c < line.length; c++) {
          const ch = line[c];
          if (ch === "(" && line[c + 1] === "|") {
            stack.push({ line: i });
            c++;
          } else if (ch === "|" && line[c + 1] === ")") {
            const start = stack.pop();
            if (start && start.line < i) {
              ranges.push({
                start: start.line + 1,
                end: i + 1,
                kind: monaco.languages.FoldingRangeKind.Region,
              });
            }
            c++;
          } else if (ch === "[" || ch === "(") {
            stack.push({ line: i });
          } else if (ch === "]" || ch === ")") {
            const start = stack.pop();
            if (start && start.line < i) {
              ranges.push({
                start: start.line + 1,
                end: i + 1,
                kind: monaco.languages.FoldingRangeKind.Region,
              });
            }
          }
        }
      }

      // Multi-line `"..."` comments fold as comment blocks.
      let inComment = false;
      let inString = false;
      let commentStart = -1;
      for (let i = 0; i < raw.length; i++) {
        const line = raw[i];
        for (let c = 0; c < line.length; c++) {
          const ch = line[c];
          if (inComment) {
            if (ch === '"') {
              inComment = false;
              if (i > commentStart) {
                ranges.push({
                  start: commentStart + 1,
                  end: i + 1,
                  kind: monaco.languages.FoldingRangeKind.Comment,
                });
              }
            }
          } else if (inString) {
            if (ch === "\\") c++;
            else if (ch === "'") {
              if (line[c + 1] === "'") c++;
              else inString = false;
            }
          } else if (ch === '"') {
            inComment = true;
            commentStart = i;
          } else if (ch === "'") {
            inString = true;
          }
        }
      }

      return ranges;
    },
  });

  // ──────────────────────────────────────────
  // 12. REFERENCES, HIGHLIGHTS & RENAME
  // ──────────────────────────────────────────
  monaco.languages.registerReferenceProvider(LANG, {
    provideReferences(model, position) {
      const word = model.getWordAtPosition(position);
      if (!word) return [];
      return codeOccurrences(model, word.word).map((r) => ({
        uri: model.uri,
        range: new monaco.Range(r.line, r.startColumn, r.line, r.endColumn),
      }));
    },
  });

  monaco.languages.registerDocumentHighlightProvider(LANG, {
    provideDocumentHighlights(model, position) {
      const word = model.getWordAtPosition(position);
      if (!word) return [];
      return codeOccurrences(model, word.word).map((r) => ({
        range: new monaco.Range(r.line, r.startColumn, r.line, r.endColumn),
        kind: monaco.languages.DocumentHighlightKind.Text,
      }));
    },
  });

  monaco.languages.registerRenameProvider(LANG, {
    provideRenameEdits(model, position, newName) {
      const word = model.getWordAtPosition(position);
      if (!word) return null;
      if (!findSymbol(model, word.word)) return null;

      return {
        edits: codeOccurrences(model, word.word).map((r) => ({
          resource: model.uri,
          versionId: model.getVersionId(),
          textEdit: {
            range: new monaco.Range(r.line, r.startColumn, r.line, r.endColumn),
            text: newName,
          },
        })),
      };
    },
    resolveRenameLocation(model, position) {
      const word = model.getWordAtPosition(position);
      if (!word) return { rejectReason: "Cannot rename this element." };
      if (
        SPECIAL_NAMES.includes(word.word) ||
        PROTO_NAMES.includes(word.word) ||
        DIRECTIVE_DOCS[word.word]
      ) {
        return { rejectReason: "Cannot rename a built-in Self element." };
      }
      if (!findSymbol(model, word.word)) {
        return {
          rejectReason: "Cannot rename this element; it is not declared in this file.",
        };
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
  });
};
