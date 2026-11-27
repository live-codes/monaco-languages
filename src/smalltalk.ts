import type * as Monaco from "monaco-editor";

/**
 * Smalltalk language support for Monaco Editor.
 *
 * Smalltalk is expression based: everything is a message send, blocks are
 * `[ ... ]` closures and the source has no statement keywords at all. The
 * tokenizer therefore colours pseudo-variables, message selectors, symbols,
 * literals and the assign/return/cascade punctuation rather than a keyword
 * list, and the editor services work from the language's own semantics
 * (block arguments, temporaries and method definitions).
 */
export default (monaco: typeof Monaco) => {
  const LANG = "smalltalk";

  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  // ──────────────────────────────────────────────────────────────────
  //  Language knowledge
  // ──────────────────────────────────────────────────────────────────

  const PSEUDO_VARIABLES = ["self", "super", "thisContext"];
  const CONSTANTS = ["true", "false", "nil"];

  const PSEUDO_DOCS: Record<string, string> = {
    self: "The receiver of the message currently executing.",
    super:
      "The receiver, but message lookup starts in the superclass of the method's defining class instead of the receiver's class.",
    thisContext:
      "The currently executing method activation as a MethodContext, giving access to the call stack and its temporaries.",
    true: "The unique instance of True, the receiver of boolean messages that evaluate their argument.",
    false: "The unique instance of False, the receiver of boolean messages that skip their argument.",
    nil: "The unique instance of UndefinedObject, used as the absent/undefined value.",
  };

  const CLASS_DOCS: Record<string, string> = {
    Object:
      "The root of the class hierarchy. Defines identity, copying, printing and the basic message protocol inherited by every object.",
    Behavior:
      "Abstract superclass of Class and Metaclass. Defines the method dictionary and method lookup.",
    Class: "A class object; instances are created by sending `new` or `basicNew`.",
    Metaclass: "The class of a class object; holds the class-side methods.",
    Boolean:
      "Abstract superclass of True and False. Defines `&`, `|`, `not`, `ifTrue:`, `ifFalse:` and the conditional evaluation protocol.",
    True: "The unique true value. Unary boolean methods evaluate their blocks.",
    False: "The unique false value. Unary boolean methods answer nil and skip their blocks.",
    UndefinedObject: "The class whose unique instance is nil.",
    Magnitude:
      "Abstract superclass of numbers, characters and dates. Adds comparison and `between:and:` to Object.",
    Number: "Abstract superclass of the numeric classes. Defines arithmetic, rounding and conversion protocol.",
    Integer: "Abstract superclass of the integral numbers. Supports exact arithmetic and bit operations.",
    SmallInteger:
      "Integers that fit in a machine word; the most common numeric type in Smalltalk code.",
    LargeInteger: "Arbitrary-precision integers, promoted to automatically when arithmetic overflows.",
    Float: "Double-precision floating point numbers.",
    Fraction: "Exact rational numbers, kept in reduced form.",
    ScaledDecimal: "Fixed-point decimals (`1.25s2`) that keep a scale for exact decimal arithmetic.",
    Character: "A single Unicode character; written in source as `$a`.",
    String:
      "A sequence of Characters. String literals use single quotes and escape a quote by doubling it (`''`).",
    Symbol:
      "An immutable, interned string. Written with a leading `#` (`#name`) or `#'quoted name'`.",
    Array:
      "A fixed-size, indexed collection. Literal arrays are written `#(1 2 3)` or `{1. 2. 3}`.",
    OrderedCollection:
      "A growable, ordered, indexed collection. The workhorse sequence class in most Smalltalk dialects.",
    SortedCollection: "An ordered collection that keeps its elements in sort order.",
    Bag: "An unordered collection that counts duplicate occurrences of its elements.",
    Set: "An unordered collection with no duplicate elements.",
    Dictionary:
      "A collection of key/value Associations. Access entries with `at:` and `at:put:`.",
    IdentityDictionary: "A Dictionary that compares keys by identity instead of equality.",
    Association: "A key/value pair, the elements of a Dictionary.",
    BlockClosure:
      "A lexical closure written `[ ... ]`. Takes arguments when written `[:a :b | ...]` and is activated with `value`.",
    Conditional:
      "Abstract superclass of conditional message sends such as `ifTrue:` and `ifFalse:`.",
    Exception:
      "The root of the exception hierarchy. Raise with `signal` and handle with `on:do:`.",
    Error: "An exception signalling a programming error.",
    Message: "The object describing a selector and its arguments; produced by `message`.",
    Stream:
      "Abstract access to sequences as a stream. ReadStream and WriteStream are the concrete subclasses.",
    ReadStream: "A stream over an existing sequence, supporting `next`, `peek` and `upTo:`.",
    WriteStream:
      "A growable stream supporting `nextPut:`, `nextPutAll:`, `print:` and `contents`.",
    Transcript:
      "The global console stream. Write with `show:`, `showln:`, `cr` and `display:`.",
    Smalltalk:
      "The global namespace. Holds class variables and lets you query the system with messages like `allClasses`.",
    Point: "A two-dimensional point with `x` and `y` coordinates.",
    Rectangle: "A rectangle with an origin and a corner; created with `origin:corner:`.",
    Date: "A calendar date without a time of day.",
    Time: "A time of day.",
    DateAndTime: "A date together with a time and a time zone.",
    Duration: "A span of time, used for timers and scheduling.",
    Delay: "Pauses the current process for a number of seconds.",
    Process: "A lightweight thread of execution managed by the scheduler.",
    Semaphore: "A classic counting semaphore for synchronisation between processes.",
    File: "Access to the filesystem: reading, writing, renaming and querying files.",
    Directory: "Access to directories and their contents.",
  };

  type SelectorDoc = { sig: string; params: string[]; doc: string };

  const SELECTOR_DOCS: Record<string, SelectorDoc> = {
    // ── Object protocol ──
    class: { sig: "object class", params: [], doc: "Answers the class of the receiver." },
    isNil: { sig: "object isNil", params: [], doc: "Answers true only for nil." },
    notNil: { sig: "object notNil", params: [], doc: "Answers true unless the receiver is nil." },
    "==": { sig: "a == b", params: ["b"], doc: "Identity comparison: true only when both are the same object." },
    "~~": { sig: "a ~~ b", params: ["b"], doc: "Identity inequality: the negation of `==`." },
    "=": { sig: "a = b", params: ["b"], doc: "Equality comparison, redefined by value classes." },
    "~=": { sig: "a ~= b", params: ["b"], doc: "Inequality: the negation of `=`." },
    printString: {
      sig: "object printString",
      params: [],
      doc: "Answers a String representation of the receiver, suitable for display and debugging.",
    },
    displayString: {
      sig: "object displayString",
      params: [],
      doc: "Answers a String representation intended for the user interface.",
    },
    printOn: {
      sig: "object printOn: aStream",
      params: ["aStream"],
      doc: "Appends the receiver's representation to a stream.",
    },
    displayOn: {
      sig: "object displayOn: aStream",
      params: ["aStream"],
      doc: "Appends a user-facing representation to a stream.",
    },
    copy: { sig: "object copy", params: [], doc: "Answers a shallow copy of the receiver." },
    deepCopy: { sig: "object deepCopy", params: [], doc: "Answers a deep copy of the receiver." },
    inspect: { sig: "object inspect", params: [], doc: "Opens an inspector on the receiver." },
    yourself: { sig: "object yourself", params: [], doc: "Answers the receiver, useful at the end of a cascade." },
    respondTo: {
      sig: "object respondTo: aSymbol",
      params: ["aSymbol"],
      doc: "Answers true when the receiver can handle the message with the given selector.",
    },
    respondsTo: {
      sig: "object respondsTo: aSymbol",
      params: ["aSymbol"],
      doc: "Answers true when the receiver can handle the message with the given selector.",
    },
    isKindOf: {
      sig: "object isKindOf: aClass",
      params: ["aClass"],
      doc: "Answers true when the receiver is an instance of aClass or one of its subclasses.",
    },
    isMemberOf: {
      sig: "object isMemberOf: aClass",
      params: ["aClass"],
      doc: "Answers true when the receiver's class is exactly aClass.",
    },
    error: { sig: "object error", params: [], doc: "Raises an Error for the receiver." },
    "error:": {
      sig: "object error: aString",
      params: ["aString"],
      doc: "Raises an Error with the given message text.",
    },

    // ── Boolean / conditional ──
    ifTrue: {
      sig: "aBoolean ifTrue: aBlock",
      params: ["aBlock"],
      doc: "Evaluates aBlock when the receiver is true; answers nil when it is false.",
    },
    ifFalse: {
      sig: "aBoolean ifFalse: aBlock",
      params: ["aBlock"],
      doc: "Evaluates aBlock when the receiver is false; answers nil when it is true.",
    },
    "ifTrue:ifFalse:": {
      sig: "aBoolean ifTrue: trueBlock ifFalse: falseBlock",
      params: ["trueBlock", "falseBlock"],
      doc: "Evaluates exactly one of the two blocks depending on the receiver.",
    },
    "ifFalse:ifTrue:": {
      sig: "aBoolean ifFalse: falseBlock ifTrue: trueBlock",
      params: ["falseBlock", "trueBlock"],
      doc: "Evaluates exactly one of the two blocks depending on the receiver.",
    },
    and: { sig: "aBoolean and: aBlock", params: ["aBlock"], doc: "Evaluates aBlock only when the receiver is true, answering a Boolean." },
    or: { sig: "aBoolean or: aBlock", params: ["aBlock"], doc: "Evaluates aBlock only when the receiver is false, answering a Boolean." },
    not: { sig: "aBoolean not", params: [], doc: "Answers the boolean negation of the receiver." },
    ifNil: {
      sig: "object ifNil: aBlock",
      params: ["aBlock"],
      doc: "Evaluates aBlock when the receiver is nil.",
    },
    ifNotNil: {
      sig: "object ifNotNil: aBlock",
      params: ["aBlock"],
      doc: "Evaluates aBlock with the receiver when it is not nil.",
    },
    "ifNil:ifNotNil:": {
      sig: "object ifNil: nilBlock ifNotNil: notNilBlock",
      params: ["nilBlock", "notNilBlock"],
      doc: "Evaluates one of the two blocks depending on whether the receiver is nil.",
    },

    // ── Control flow ──
    "whileTrue:": {
      sig: "aBlock whileTrue: aBody",
      params: ["aBody"],
      doc: "Evaluates aBody repeatedly while aBlock answers true.",
    },
    "whileFalse:": {
      sig: "aBlock whileFalse: aBody",
      params: ["aBody"],
      doc: "Evaluates aBody repeatedly while aBlock answers false.",
    },
    whileTrue: { sig: "aBlock whileTrue", params: [], doc: "Evaluates aBlock repeatedly while it answers true." },
    whileFalse: { sig: "aBlock whileFalse", params: [], doc: "Evaluates aBlock repeatedly while it answers false." },
    timesRepeat: {
      sig: "anInteger timesRepeat: aBlock",
      params: ["aBlock"],
      doc: "Evaluates aBlock anInteger times.",
    },
    "to:do:": {
      sig: "start to: stop do: aBlock",
      params: ["stop", "aBlock"],
      doc: "Evaluates aBlock once for each integer from start to stop inclusive.",
    },
    "to:by:do:": {
      sig: "start to: stop by: step do: aBlock",
      params: ["stop", "step", "aBlock"],
      doc: "Evaluates aBlock for each value from start to stop stepping by step.",
    },
    value: { sig: "aBlock value", params: [], doc: "Activates a zero-argument block and answers its result." },
    "value:": { sig: "aBlock value: anObject", params: ["anObject"], doc: "Activates a one-argument block." },
    "value:value:": {
      sig: "aBlock value: a value: b",
      params: ["a", "b"],
      doc: "Activates a two-argument block.",
    },
    "on:do:": {
      sig: "aBlock on: anException do: handlerBlock",
      params: ["anException", "handlerBlock"],
      doc: "Evaluates aBlock, passing any matching exception to handlerBlock.",
    },
    ensure: {
      sig: "aBlock ensure: cleanupBlock",
      params: ["cleanupBlock"],
      doc: "Evaluates aBlock and always evaluates cleanupBlock afterwards, even on non-local return.",
    },
    signal: { sig: "anException signal", params: [], doc: "Raises the receiver as an exception." },
    "signal:": { sig: "anException signal: aString", params: ["aString"], doc: "Raises the receiver with an error message." },
    "raise:": { sig: "anException raise: aString", params: ["aString"], doc: "Raises the exception with a message." },

    // ── Collections ──
    size: { sig: "aCollection size", params: [], doc: "Answers the number of elements in the collection." },
    isEmpty: { sig: "aCollection isEmpty", params: [], doc: "Answers true when the collection has no elements." },
    notEmpty: { sig: "aCollection notEmpty", params: [], doc: "Answers true when the collection has at least one element." },
    first: { sig: "aCollection first", params: [], doc: "Answers the first element." },
    last: { sig: "aCollection last", params: [], doc: "Answers the last element." },
    "at:": { sig: "aCollection at: anIndex", params: ["anIndex"], doc: "Answers the element at a one-based index." },
    "at:put:": {
      sig: "aCollection at: aKey put: aValue",
      params: ["aKey", "aValue"],
      doc: "Stores aValue under aKey and answers aValue.",
    },
    "add:": { sig: "aCollection add: anObject", params: ["anObject"], doc: "Adds anObject to the collection and answers it." },
    "addAll:": { sig: "aCollection addAll: anotherCollection", params: ["anotherCollection"], doc: "Adds every element of anotherCollection." },
    "remove:": { sig: "aCollection remove: anObject", params: ["anObject"], doc: "Removes anObject and answers it." },
    "remove:ifAbsent:": {
      sig: "aCollection remove: anObject ifAbsent: aBlock",
      params: ["anObject", "aBlock"],
      doc: "Removes anObject, evaluating aBlock when it is absent.",
    },
    do: { sig: "aCollection do: aBlock", params: ["aBlock"], doc: "Evaluates aBlock with each element in order." },
    "collect:": {
      sig: "aCollection collect: aBlock",
      params: ["aBlock"],
      doc: "Answers a new collection of the results of aBlock for each element.",
    },
    "select:": {
      sig: "aCollection select: aBlock",
      params: ["aBlock"],
      doc: "Answers the elements for which aBlock answers true.",
    },
    "reject:": {
      sig: "aCollection reject: aBlock",
      params: ["aBlock"],
      doc: "Answers the elements for which aBlock answers false.",
    },
    "detect:": {
      sig: "aCollection detect: aBlock",
      params: ["aBlock"],
      doc: "Answers the first element for which aBlock answers true.",
    },
    "detect:ifNone:": {
      sig: "aCollection detect: aBlock ifNone: noneBlock",
      params: ["aBlock", "noneBlock"],
      doc: "Answers the first matching element, or evaluates noneBlock when none matches.",
    },
    "inject:into:": {
      sig: "aCollection inject: initial into: aBlock",
      params: ["initial", "aBlock"],
      doc: "Folds aBlock over the elements starting from initial and answers the final accumulator.",
    },
    "includes:": {
      sig: "aCollection includes: anObject",
      params: ["anObject"],
      doc: "Answers true when anObject is an element of the collection.",
    },
    "keysAndValuesDo:": {
      sig: "aDictionary keysAndValuesDo: aBlock",
      params: ["aBlock"],
      doc: "Evaluates a two-argument block with each key and value (or index and value).",
    },
    "keysDo:": {
      sig: "aDictionary keysDo: aBlock",
      params: ["aBlock"],
      doc: "Evaluates aBlock with each key of the dictionary.",
    },
    "valuesDo:": {
      sig: "aDictionary valuesDo: aBlock",
      params: ["aBlock"],
      doc: "Evaluates aBlock with each value of the dictionary.",
    },
    "copyFrom:to:": {
      sig: "aCollection copyFrom: start to: stop",
      params: ["start", "stop"],
      doc: "Answers a copy of the elements from start to stop inclusive.",
    },
    "join:": {
      sig: "aCollection join: aSeparator",
      params: ["aSeparator"],
      doc: "Answers a String of the elements separated by aSeparator.",
    },
    sort: { sig: "aCollection sort", params: [], doc: "Answers a sorted copy of the collection." },
    sorted: { sig: "aCollection sorted", params: [], doc: "Answers a sorted copy of the collection." },
    "sorted:": {
      sig: "aCollection sorted: aSortBlock",
      params: ["aSortBlock"],
      doc: "Answers a copy sorted using the two-argument comparison block.",
    },
    reverse: { sig: "aCollection reverse", params: [], doc: "Answers a copy with the elements in reverse order." },
    "occurrencesOf:": {
      sig: "aCollection occurrencesOf: anObject",
      params: ["anObject"],
      doc: "Answers how many times anObject appears in the collection.",
    },
    "with:": { sig: "aClass with: anObject", params: ["anObject"], doc: "Answers a new instance containing the argument." },
    "with:with:": {
      sig: "aClass with: a with: b",
      params: ["a", "b"],
      doc: "Answers a new instance containing both arguments.",
    },
    new: { sig: "aClass new", params: [], doc: "Answers a new initialized instance of the receiver class." },
    "new:": { sig: "aClass new: anInteger", params: ["anInteger"], doc: "Answers a new instance sized for anInteger elements." },
    basicNew: { sig: "aClass basicNew", params: [], doc: "Answers a new instance without sending `initialize`." },

    // ── Numbers ──
    "+": { sig: "a + b", params: ["b"], doc: "Answers the sum of the receiver and the argument." },
    "-": { sig: "a - b", params: ["b"], doc: "Answers the difference between the receiver and the argument." },
    "*": { sig: "a * b", params: ["b"], doc: "Answers the product of the receiver and the argument." },
    "/": { sig: "a / b", params: ["b"], doc: "Answers the exact quotient; integers answer a Fraction when not divisible." },
    "//": { sig: "a // b", params: ["b"], doc: "Answers the integer quotient, rounded towards negative infinity." },
    "\\\\": { sig: "a \\\\ b", params: ["b"], doc: "Answers the remainder of the integer division." },
    "quo:": { sig: "a quo: b", params: ["b"], doc: "Answers the integer quotient, truncated towards zero." },
    "rem:": { sig: "a rem: b", params: ["b"], doc: "Answers the remainder with the sign of the receiver." },
    "mod:": { sig: "a mod: b", params: ["b"], doc: "Answers the modulus, always with the sign of the divisor." },
    abs: { sig: "aNumber abs", params: [], doc: "Answers the absolute value of the receiver." },
    negated: { sig: "aNumber negated", params: [], doc: "Answers the arithmetic negation of the receiver." },
    sqrt: { sig: "aNumber sqrt", params: [], doc: "Answers the square root of the receiver." },
    squared: { sig: "aNumber squared", params: [], doc: "Answers the receiver multiplied by itself." },
    "max:": { sig: "aNumber max: anotherNumber", params: ["anotherNumber"], doc: "Answers the greater of the two numbers." },
    "min:": { sig: "aNumber min: anotherNumber", params: ["anotherNumber"], doc: "Answers the lesser of the two numbers." },
    "between:and:": {
      sig: "aNumber between: low and: high",
      params: ["low", "high"],
      doc: "Answers true when the receiver lies between the two bounds inclusive.",
    },
    "rounded": { sig: "aNumber rounded", params: [], doc: "Answers the nearest integer." },
    floor: { sig: "aNumber floor", params: [], doc: "Answers the largest integer not greater than the receiver." },
    ceiling: { sig: "aNumber ceiling", params: [], doc: "Answers the smallest integer not less than the receiver." },
    truncated: { sig: "aNumber truncated", params: [], doc: "Answers the integer part of the receiver." },
    "printOn:base:": {
      sig: "aNumber printOn: aStream base: aRadix",
      params: ["aStream", "aRadix"],
      doc: "Appends the receiver in the given radix to the stream.",
    },
    asString: { sig: "anObject asString", params: [], doc: "Answers a String representation of the receiver." },
    asInteger: { sig: "anObject asInteger", params: [], doc: "Answers the receiver converted to an Integer." },
    asFloat: { sig: "anObject asFloat", params: [], doc: "Answers the receiver converted to a Float." },
    asSymbol: { sig: "anObject asSymbol", params: [], doc: "Answers the receiver converted to a Symbol." },
    asNumber: { sig: "anObject asNumber", params: [], doc: "Answers the receiver converted to a Number." },

    // ── Strings / Symbols ──
    asUppercase: { sig: "aString asUppercase", params: [], doc: "Answers a copy of the string with all characters uppercased." },
    asLowercase: { sig: "aString asLowercase", params: [], doc: "Answers a copy of the string with all characters lowercased." },
    asCapitalized: { sig: "aString asCapitalized", params: [], doc: "Answers a copy with the first character uppercased." },
    capitalized: { sig: "aString capitalized", params: [], doc: "Answers a copy with the first character of each word uppercased." },
    reversed: { sig: "aString reversed", params: [], doc: "Answers a copy of the string with the characters reversed." },
    "indexOf:": {
      sig: "aString indexOf: aCharacter",
      params: ["aCharacter"],
      doc: "Answers the one-based index of the first occurrence, or zero if absent.",
    },
    "subStrings:": {
      sig: "aString subStrings: separators",
      params: ["separators"],
      doc: "Answers an OrderedCollection of the substrings divided by the separators.",
    },
    "beginsWith:": {
      sig: "aString beginsWith: aString2",
      params: ["aString2"],
      doc: "Answers true when the receiver starts with the argument.",
    },
    "endsWith:": {
      sig: "aString endsWith: aString2",
      params: ["aString2"],
      doc: "Answers true when the receiver ends with the argument.",
    },
    "includesSubstring:": {
      sig: "aString includesSubstring: aSubstring",
      params: ["aSubstring"],
      doc: "Answers true when the argument occurs within the receiver.",
    },
    trimBoth: { sig: "aString trimBoth", params: [], doc: "Answers a copy with leading and trailing whitespace removed." },
    trimLeft: { sig: "aString trimLeft", params: [], doc: "Answers a copy with leading whitespace removed." },
    trimRight: { sig: "aString trimRight", params: [], doc: "Answers a copy with trailing whitespace removed." },
    "nextPut:": { sig: "aStream nextPut: anObject", params: ["anObject"], doc: "Writes one element to the stream." },
    "nextPutAll:": {
      sig: "aStream nextPutAll: aCollection",
      params: ["aCollection"],
      doc: "Writes all elements of the collection to the stream.",
    },
    "print:": { sig: "aStream print: anObject", params: ["anObject"], doc: "Writes anObject's printString to the stream." },
    "show:": { sig: "aStream show: anObject", params: ["anObject"], doc: "Writes anObject's displayString to the stream." },
    "showln:": {
      sig: "aStream showln: anObject",
      params: ["anObject"],
      doc: "Writes anObject's displayString followed by a newline to the stream.",
    },
    contents: { sig: "aStream contents", params: [], doc: "Answers the elements written to the stream as a collection." },
    cr: { sig: "aStream cr", params: [], doc: "Writes a newline to the stream." },
    "next": { sig: "aStream next", params: [], doc: "Reads and answers the next element, or nil at the end." },
    "peek": { sig: "aStream peek", params: [], doc: "Answers the next element without consuming it." },
  };

  const SNIPPETS: { label: string; detail: string; insert: string }[] = [
    { label: "method", detail: "Unary method definition", insert: "${1:name}\n\t\"${2:comment}\"\n\t${0}" },
    { label: "method-keyword", detail: "Keyword method definition", insert: "${1:name}: ${2:arg}\n\t\"${3:comment}\"\n\t^ ${0}" },
    { label: "method-args", detail: "Multi-keyword method definition", insert: "${1:name}: ${2:arg1} ${3:and}: ${4:arg2}\n\t${0}" },
    { label: "method-binary", detail: "Binary method definition", insert: "${1:+} ${2:other}\n\t${0}" },
    { label: "method-class", detail: "Class-side method definition", insert: "${1:Class} class >> ${2:name}\n\t${0}" },
    { label: "temps", detail: "Temporary variable declaration", insert: "| ${1:a} ${2:b} |\n${0}" },
    { label: "block", detail: "Zero-argument block", insert: "[ ${0} ]" },
    { label: "block-args", detail: "Block with arguments", insert: "[:${1:each} | ${0} ]" },
    { label: "ifTrue", detail: "ifTrue: conditional", insert: "${1:condition} ifTrue: [ ${0} ]" },
    { label: "ifTrue-ifFalse", detail: "ifTrue:ifFalse: conditional", insert: "${1:condition}\n\tifTrue: [ ${2} ]\n\tifFalse: [ ${0} ]" },
    { label: "ifNil", detail: "ifNil: conditional", insert: "${1:value} ifNil: [ ${0} ]" },
    { label: "whileTrue", detail: "whileTrue: loop", insert: "[ ${1:condition} ] whileTrue: [ ${0} ]" },
    { label: "timesRepeat", detail: "Repeat a block n times", insert: "${1:n} timesRepeat: [ ${0} ]" },
    { label: "toDo", detail: "Integer loop", insert: "${1:1} to: ${2:10} do: [:${3:i} | ${0} ]" },
    { label: "collect", detail: "Map over a collection", insert: "${1:collection} collect: [:${2:each} | ${0} ]" },
    { label: "select", detail: "Filter a collection", insert: "${1:collection} select: [:${2:each} | ${0} ]" },
    { label: "inject", detail: "Fold a collection", insert: "${1:collection} inject: ${2:0} into: [:${3:sum} :${4:each} | ${0} ]" },
    { label: "do", detail: "Iterate a collection", insert: "${1:collection} do: [:${2:each} | ${0} ]" },
    { label: "cascade", detail: "Cascade of messages", insert: "${1:receiver}\n\t${2:firstMessage};\n\t${0}" },
    { label: "class-def", detail: "Subclass definition", insert: "${1:Object} subclass: #${2:Name}\n\tinstanceVariableNames: '${3}'\n\tclassVariableNames: ''\n\tpackage: '${4:Demo}'." },
    { label: "transcript", detail: "Print a line to the Transcript", insert: "Transcript showln: ${0}." },
    { label: "exception", detail: "Signal and handle an exception", insert: "[ ${1:code} ] on: ${2:Error} do: [:${3:error} | ${0} ]." },
    { label: "new", detail: "Instantiate a class", insert: "${1:Class} new" },
  ];

  // ──────────────────────────────────────────────────────────────────
  //  1. Register language
  // ──────────────────────────────────────────────────────────────────

  monaco.languages.register({
    id: LANG,
    extensions: [".st"],
    aliases: ["Smalltalk", "smalltalk", "st"],
    mimetypes: ["text/x-smalltalk"],
  });

  // ──────────────────────────────────────────────────────────────────
  //  2. Monarch tokenizer
  // ──────────────────────────────────────────────────────────────────

  monaco.languages.setMonarchTokensProvider(LANG, {
    defaultToken: "",
    tokenPostfix: ".st",

    pseudoVariables: PSEUDO_VARIABLES,
    constants: CONSTANTS,

    operators: [
      "~=", "==", "~~", "<=", ">=", "<<", ">>", "->", ":=",
      "+", "-", "*", "/", "//", "\\\\", "@", ",", "|", "&", "=", "<", ">",
    ],

    symbols: /[=><!~?:&|+\-*\/\\^%@,]+/,

    tokenizer: {
      root: [
        // Smalltalk comments are double-quoted text.
        [/"/, "comment", "@comment"],

        // Symbols: #name, keyword symbols like #at:put:, quoted #'name' and
        // the literal openers #( #[' #{.
        [/#'(?:[^']|'')*'/, "constant.symbol"],
        [/#\(/, "constant.symbol"],
        [/#\[/, "constant.symbol"],
        [/#\{/, "constant.symbol"],
        [/#[A-Za-z_]\w*(?::[A-Za-z_]\w*)*:?/, "constant.symbol"],
        [/#/, "constant.symbol"],

        // Character literal: $a, $ , $', $).
        [/\$./, "string.char"],

        // Single-quoted strings; a quote inside one is escaped by doubling it.
        [/'/, "string", "@string"],

        // Method pragmas such as <primitive: 70> and <gtWorld: #...>.
        [/<[A-Za-z_]\w*(?::\s*[^>]*)?>/, "keyword"],

        // Numbers: radix literals first, then scaled decimals, floats, integers.
        [/[0-9]+r[0-9A-Za-z]+/, "number"],
        [/[0-9]+\.[0-9]+s[0-9]+/, "number.float"],
        [/[0-9]+\.[0-9]+(?:[eE][\-+]?[0-9]+)?/, "number.float"],
        [/[0-9]+[eE][\-+]?[0-9]+/, "number.float"],
        [/[0-9]+/, "number"],

        // Keyword message selectors: at:put:, ifTrue:, printOn:.
        [/[A-Za-z_]\w*(?::[A-Za-z_]\w*)+:?/, {
          cases: {
            "@pseudoVariables": "keyword",
            "@default": "identifier.function",
          },
        }],
        [/[A-Za-z_]\w*:(?!=)/, {
          cases: {
            "@pseudoVariables": "keyword",
            "@default": "identifier.function",
          },
        }],

        // Identifiers, pseudo-variables and the boolean/nil constants.
        [/[A-Za-z_]\w*/, {
          cases: {
            "@pseudoVariables": "keyword",
            "@constants": "constant",
            "@default": "identifier",
          },
        }],

        { include: "@whitespace" },

        // Brackets and grouping.
        [/[{}()\[\]]/, "@brackets"],

        // Assignment and return.
        [/:=/, "operator"],
        [/\^/, "keyword"],

        // Statement separator, cascade separator and argument separators.
        [/[;.,]/, "delimiter"],

        // The vertical bar: block/temporary syntax, or the binary message.
        [/\|/, "delimiter"],

        // Remaining operators.
        [/@symbols/, {
          cases: {
            "@operators": "operator",
            "@default": "",
          },
        }],
      ],

      whitespace: [[/[ \t\r\n]+/, "white"]],

      comment: [
        [/[^"]+/, "comment"],
        [/"/, "comment", "@pop"],
      ],

      string: [
        [/''/, "string.escape"],
        [/'/, "string", "@pop"],
        [/[^']+/, "string"],
      ],
    },
  } as any);

  // ──────────────────────────────────────────────────────────────────
  //  3. Language configuration
  // ──────────────────────────────────────────────────────────────────

  monaco.languages.setLanguageConfiguration(LANG, {
    comments: { blockComment: ['"', '"'] },
    brackets: [
      ["{", "}"],
      ["[", "]"],
      ["(", ")"],
    ],
    autoClosingPairs: [
      { open: "{", close: "}" },
      { open: "[", close: "]" },
      { open: "(", close: ")" },
      { open: "'", close: "'", notIn: ["string"] },
      { open: '"', close: '"', notIn: ["string", "comment"] },
    ],
    surroundingPairs: [
      { open: "{", close: "}" },
      { open: "[", close: "]" },
      { open: "(", close: ")" },
      { open: "'", close: "'" },
      { open: '"', close: '"' },
    ],
    indentationRules: {
      increaseIndentPattern: /(\[|\()\s*$/,
      decreaseIndentPattern: /^\s*[\]\)]/,
    },
    folding: {
      markers: {
        start: /^\s*"\{\{\{/,
        end: /^\s*"\}\}\}/,
      },
    },
    wordPattern: /[A-Za-z_]\w*(?::[A-Za-z_]\w*)*:?/g,
    onEnterRules: [
      {
        beforeText: /^\s*[^".]*\[\s*$/,
        afterText: /^\s*\]/,
        action: { indentAction: monaco.languages.IndentAction.IndentOutdent },
      },
      {
        beforeText: /^\s*[^".]*\[\s*$/,
        action: { indentAction: monaco.languages.IndentAction.Indent },
      },
    ],
  });

  // ──────────────────────────────────────────────────────────────────
  //  Shared parsing helpers
  // ──────────────────────────────────────────────────────────────────

  // Replace literals and comments with spaces so only code remains, keeping
  // every column in place.
  const codeOf = (line: string) =>
    line
      .replace(/"(?:[^"]|"")*"/g, (m) => " ".repeat(m.length))
      .replace(/'(?:[^']|'')*'/g, (m) => " ".repeat(m.length));

  const indentOf = (line: string) => {
    let n = 0;
    while (n < line.length && (line[n] === " " || line[n] === "\t")) n++;
    return n;
  };

  type Sym = {
    name: string;
    selector: string;
    kind: "class" | "method" | "variable";
    line: number;
    col: number;
    detail: string;
    args?: string[];
    doc?: string;
  };

  const commentBefore = (lines: string[], lineIndex: number) => {
    const docs: string[] = [];
    for (let i = lineIndex - 1; i >= 0; i--) {
      const t = lines[i].trim();
      if (t.startsWith('"')) {
        docs.unshift(t.replace(/^"+|"+$/g, "").trim());
      } else if (t === "") {
        continue;
      } else {
        break;
      }
    }
    return docs.filter(Boolean).join("\n");
  };

  const CLASS_RE = /^(\s*)([A-Za-z_]\w*)\s+subclass:\s*#?([A-Za-z_]\w*)/;
  const IVAR_RE = /instanceVariableNames:\s*'([^']*)'/;
  const EXTEND_RE =
    /^(\s*)([A-Za-z_]\w*)\s+(class\s+)?>>\s*([A-Za-z_]\w*(?::[A-Za-z_]\w*)*:?|[+\-*\/\\<>=~@,|&]+)/;
  const HEADER_RE =
    /^(\s*)([A-Za-z_]\w*(?::\s*[A-Za-z_]\w*)*:?|[+\-*\/\\<>=~@,|&]+)\s*(<[^>]*>)?\s*$/;

  const selectorArgs = (selector: string) => {
    const names: string[] = [];
    const re = /:\s*([A-Za-z_]\w*)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(selector)) !== null) names.push(m[1]);
    return names;
  };

  // The short name of a selector, for display and lookup: the first keyword
  // of a keyword message (`at:put:` → `at`) or the selector itself.
  const selectorName = (selector: string) => {
    const kw = selector.match(/^[A-Za-z_]\w*/);
    return kw ? kw[0] : selector;
  };

  const parseSymbols = (model: Monaco.editor.ITextModel): Sym[] => {
    const lines = model.getLinesContent();
    const symbols: Sym[] = [];
    const seen = new Set<string>();

    for (let i = 0; i < lines.length; i++) {
      const code = codeOf(lines[i]);
      let m: RegExpMatchArray | null;

      if ((m = code.match(CLASS_RE))) {
        const name = m[3];
        if (seen.has("class:" + name)) continue;
        seen.add("class:" + name);
        symbols.push({
          name,
          selector: name,
          kind: "class",
          line: i + 1,
          col: m.index! + m[0].indexOf(name) + 1,
          detail: `${m[2]} subclass: #${name}`,
          doc: commentBefore(lines, i),
        });

        // The class's instance variables, declared a few lines further on.
        for (let j = i; j < Math.min(lines.length, i + 6); j++) {
          const iv = lines[j].match(IVAR_RE);
          if (!iv) continue;
          const namesStart = lines[j].indexOf(iv[1], lines[j].indexOf("instanceVariableNames"));
          for (const n of iv[1].match(/[A-Za-z_]\w*/g) ?? []) {
            const key = "ivar:" + name + "." + n;
            if (seen.has(key)) continue;
            seen.add(key);
            symbols.push({
              name: n,
              selector: n,
              kind: "variable",
              line: j + 1,
              col: (namesStart >= 0 ? namesStart : 0) + iv[1].indexOf(n) + 1,
              detail: `${name} instance variable`,
              doc: commentBefore(lines, i),
            });
          }
        }
        continue;
      }

      if ((m = code.match(EXTEND_RE))) {
        const owner = m[2] + (m[3] ? " class" : "");
        const selector = m[4];
        if (seen.has(owner + ">>" + selector)) continue;
        seen.add(owner + ">>" + selector);
        symbols.push({
          name: selectorName(selector),
          selector,
          kind: "method",
          line: i + 1,
          col: m.index! + m[0].indexOf(selector) + 1,
          detail: `${owner} >> ${selector}`,
          args: selectorArgs(selector),
          doc: commentBefore(lines, i),
        });
        continue;
      }

      // Method-file style: a selector on its own line followed by a body that
      // is indented further. Statements (assignments, sends, returns) never
      // match HEADER_RE because it requires the line to hold just the selector.
      if ((m = code.match(HEADER_RE))) {
        const indent = indentOf(code);
        const trimmed = m[2];
        const next = lines
          .slice(i + 1)
          .findIndex((line) => codeOf(line).trim() !== "");
        const nextIndex = next < 0 ? -1 : i + 1 + next;
        const isMethod =
          nextIndex >= 0 && indentOf(codeOf(lines[nextIndex])) > indent;
        if (!isMethod) continue;
        if (
          PSEUDO_VARIABLES.includes(trimmed) ||
          CONSTANTS.includes(trimmed)
        )
          continue;
        if (seen.has("method:" + trimmed)) continue;
        seen.add("method:" + trimmed);
        symbols.push({
          name: selectorName(trimmed),
          selector: trimmed,
          kind: "method",
          line: i + 1,
          col: m.index! + m[1].length + 1,
          detail: trimmed,
          args: selectorArgs(trimmed),
          doc: commentBefore(lines, i),
        });
      }
    }

    return symbols;
  };

  const findSymbol = (model: Monaco.editor.ITextModel, name: string) =>
    parseSymbols(model).find(
      (s) => s.selector === name || s.name === name || s.selector.replace(/:$/, "") === name,
    );

  const selectorParts = (selector: string) =>
    selector.match(/[A-Za-z_]\w*:/g) ?? [];

  // Documentation for the token under the cursor. Unary/binary selectors and
  // whole keyword selectors match directly; a bare keyword such as `into`
  // resolves to the documented selector that uses it (`inject:into:`).
  const docForWord = (word: string): { selector: string; info: SelectorDoc } | null => {
    if (SELECTOR_DOCS[word]) return { selector: word, info: SELECTOR_DOCS[word] };
    const key = word + ":";
    const matches = Object.keys(SELECTOR_DOCS).filter((s) =>
      selectorParts(s).includes(key),
    );
    if (!matches.length) return null;
    matches.sort((a, b) => a.length - b.length);
    return { selector: matches[0], info: SELECTOR_DOCS[matches[0]] };
  };

  // Reconstruct the keyword message being sent at the cursor. The keyboard
  // tokens seen so far either end with all of a selector's keyword parts (a
  // fully typed multi-keyword message) or with the first part only (the
  // message has just started). The longest such selector wins.
  const selectorHelp = (before: string) => {
    const tokens = before.match(/[A-Za-z_]\w*:/g) ?? [];
    const last = tokens[tokens.length - 1];
    if (!last) return null;

    let best: { selector: string; info: SelectorDoc; active: number } | null = null;
    let bestRank = -1;
    for (const [selector, info] of Object.entries(SELECTOR_DOCS)) {
      const parts = selectorParts(selector);
      if (!parts.length) continue;

      let active = -1;
      if (parts.length <= tokens.length) {
        const tail = tokens.slice(tokens.length - parts.length);
        if (tail.join("") === parts.join("")) active = parts.length - 1;
      }
      if (active === -1 && parts[0] === last) active = 0;
      if (active === -1) continue;

      const rank = active === parts.length - 1 ? parts.length + 100 : parts.length;
      if (rank > bestRank) {
        bestRank = rank;
        best = { selector, info, active };
      }
    }
    return best;
  };

  // ──────────────────────────────────────────────────────────────────
  //  4. Scope-aware binding resolution (definition + rename)
  // ──────────────────────────────────────────────────────────────────

  type Scope = { start: number; end: number; names: Set<string> };

  const resolveBinding = (
    model: Monaco.editor.ITextModel,
    position: Monaco.Position,
  ) => {
    const word = model.getWordAtPosition(position);
    if (!word) return null;
    const name = word.word;

    const lines = model.getLinesContent();
    const lineStart: number[] = [];
    let size = 0;
    for (let i = 0; i < lines.length; i++) {
      lineStart.push(size);
      size += lines[i].length + 1;
    }
    const at = (line: number, col: number) => lineStart[line] + col;

    // Brackets group expressions; only `[ ... ]` creates a variable scope,
    // but keeping all three lets a declaration bind to the innermost block.
    const scopes: Scope[] = [];
    const open: Scope[] = [];
    for (let i = 0; i < lines.length; i++) {
      const code = codeOf(lines[i]);
      for (let c = 0; c < code.length; c++) {
        const ch = code[c];
        if (ch === "[" || ch === "(" || ch === "{") {
          const scope: Scope = { start: at(i, c), end: Infinity, names: new Set() };
          scopes.push(scope);
          open.push(scope);
        } else if (ch === "]" || ch === ")" || ch === "}") {
          const scope = open.pop();
          if (scope) scope.end = at(i, c);
        }
      }
    }
    const eof = at(Math.max(0, lines.length - 1), (lines[lines.length - 1] ?? "").length);
    for (const scope of open) scope.end = eof;

    // File-level scope so top-level temporaries resolve like any other binding.
    scopes.unshift({ start: 0, end: eof, names: new Set<string>() });

    const enclosing = (offset: number) => {
      let found: Scope | undefined;
      for (const scope of scopes) {
        if (scope.start <= offset && offset <= scope.end) {
          if (!found || scope.start > found.start) found = scope;
        }
      }
      return found;
    };
    const startingAt = (offset: number) =>
      scopes.find((scope) => scope.start === offset);
    const declaring = (offset: number) => {
      let found: Scope | undefined;
      for (const scope of scopes) {
        if (
          scope.start <= offset &&
          offset <= scope.end &&
          scope.names.has(name)
        ) {
          if (!found || scope.start > found.start) found = scope;
        }
      }
      return found;
    };

    type Decl = { start: number; end: number; scope?: Scope };
    const declarations: Decl[] = [];
    const declare = (scope: Scope | undefined, start: number, end: number) => {
      if (scope) scope.names.add(name);
      declarations.push({ start, end, scope });
    };

    for (let i = 0; i < lines.length; i++) {
      const code = codeOf(lines[i]);

      // Block arguments: [:each | ...] and [:a :b | ...].
      const blockArgs = /\[\s*((?::[A-Za-z_]\w*\s*)+)\|/g;
      let m: RegExpExecArray | null;
      while ((m = blockArgs.exec(code)) !== null) {
        const inner = m[1];
        const innerStart = m.index + m[0].indexOf(inner);
        const scope = startingAt(at(i, m.index));
        const nameRe = /:([A-Za-z_]\w*)/g;
        let n: RegExpExecArray | null;
        while ((n = nameRe.exec(inner)) !== null) {
          if (n[1] !== name) continue;
          const start = at(i, innerStart + n.index + 1);
          declare(scope, start, start + name.length);
        }
      }

      // Temporaries: a leading `| a b |`, either at the start of a line or
      // directly after an opening bracket.
      const temps = /(?:\[|^)(\s*)\|([^|]*)\|/g;
      while ((m = temps.exec(code)) !== null) {
        const names = m[2];
        const namesStart = m.index + m[0].indexOf(names);
        const owner = m[0].startsWith("[")
          ? startingAt(at(i, m.index))
          : enclosing(at(i, m.index));
        const nameRe = /[A-Za-z_]\w*/g;
        let n: RegExpExecArray | null;
        while ((n = nameRe.exec(names)) !== null) {
          if (n[0] !== name) continue;
          const start = at(i, namesStart + n.index);
          declare(owner, start, start + name.length);
        }
      }
    }

    const resolve = (start: number, end: number) => {
      for (const decl of declarations) {
        if (decl.start <= start && end <= decl.end) return decl.scope;
      }
      return declaring(start);
    };

    const cursorLine = position.lineNumber - 1;
    const cursor = resolve(
      at(cursorLine, word.startColumn - 1),
      at(cursorLine, word.endColumn - 1),
    );
    const targetStart = cursor ? cursor.start : -1;
    const decl =
      targetStart === -1
        ? undefined
        : declarations.find((d) => d.scope && d.scope.start === targetStart);

    type Occurrence = { line: number; startColumn: number; endColumn: number };
    const occurrences: Occurrence[] = [];
    let declarationRange: Occurrence | null = null;
    const occurrence = new RegExp("\\b" + esc(name) + "\\b", "g");
    for (let i = 0; i < lines.length; i++) {
      const code = codeOf(lines[i]);
      occurrence.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = occurrence.exec(code)) !== null) {
        const start = at(i, m.index);
        const end = start + name.length;
        const scope = resolve(start, end);
        if ((scope ? scope.start : -1) !== targetStart) continue;
        const before = code.slice(0, m.index).replace(/\s+$/, "");
        // Symbol and character literals are not variable references.
        if (before.endsWith("#") || before.endsWith("$")) continue;
        // A message selector (`name:`) is not a variable reference either.
        if (code[m.index + name.length] === ":") continue;
        const range: Occurrence = {
          line: i + 1,
          startColumn: m.index + 1,
          endColumn: m.index + 1 + name.length,
        };
        occurrences.push(range);
        if (decl && decl.start <= start && end <= decl.end) declarationRange = range;
      }
    }

    return {
      name,
      declared: declarationRange !== null,
      declaration: declarationRange,
      occurrences,
    };
  };

  // ──────────────────────────────────────────────────────────────────
  //  5. Completion provider
  // ──────────────────────────────────────────────────────────────────

  monaco.languages.registerCompletionItemProvider(LANG, {
    triggerCharacters: [":", "#", "["],
    provideCompletionItems(model, position) {
      const CIK = monaco.languages.CompletionItemKind;
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };
      const before = model.getValueInRange({
        startLineNumber: position.lineNumber,
        startColumn: 1,
        endLineNumber: position.lineNumber,
        endColumn: word.startColumn,
      });
      const suggestions: any[] = [];
      const seen = new Set<string>();

      const add = (item: any) => {
        if (seen.has(item.label)) return;
        seen.add(item.label);
        suggestions.push({ ...item, range });
      };

      // Locals and file symbols first: they are what a programmer reaches for.
      const types = new Set<string>();
      for (const sym of parseSymbols(model)) {
        if (seen.has(sym.name)) continue;
        seen.add(sym.name);
        if (sym.kind === "class") {
          add({
            label: sym.name,
            kind: CIK.Class,
            insertText: sym.name,
            detail: sym.detail,
            documentation: sym.doc ? { value: sym.doc } : undefined,
            sortText: "0_" + sym.name,
          });
        } else if (sym.kind === "method") {
          add({
            label: sym.selector,
            kind: CIK.Method,
            insertText: sym.selector,
            detail: sym.detail,
            documentation: sym.doc ? { value: sym.doc } : undefined,
            sortText: "0_" + sym.selector,
          });
        }
      }

      // Temporaries (`| a b |`) and block arguments (`[:each |`).
      const text = model.getValue();
      const collect = (re: RegExp, detail: string, sortPrefix: string) => {
        let m: RegExpExecArray | null;
        re.lastIndex = 0;
        while ((m = re.exec(text)) !== null) {
          for (const name of m[1].match(/[A-Za-z_]\w*/g) ?? []) {
            if (types.has(name) || seen.has(name)) continue;
            types.add(name);
            add({
              label: name,
              kind: CIK.Variable,
              insertText: name,
              detail,
              sortText: sortPrefix + name,
            });
          }
        }
      };
      collect(/(?:\[|^)\s*\|([^|]*)\|/g, "temporary", "1_");
      collect(/\[\s*((?::\s*[A-Za-z_]\w*\s*)+)\|/g, "block argument", "1_");

      // Classes.
      for (const name of Object.keys(CLASS_DOCS)) {
        add({
          label: name,
          kind: CIK.Class,
          insertText: name,
          detail: `class ${name}`,
          documentation: { value: CLASS_DOCS[name] },
          sortText: "2_" + name,
        });
      }

      // Message selectors with their signature as detail.
      for (const [selector, info] of Object.entries(SELECTOR_DOCS)) {
        add({
          label: selector,
          kind: CIK.Method,
          insertText: selector,
          detail: info.sig,
          documentation: { value: info.doc },
          sortText: "3_" + selector,
        });
      }

      // Pseudo-variables and singletons.
      for (const name of [...PSEUDO_VARIABLES, ...CONSTANTS]) {
        add({
          label: name,
          kind: CONSTANTS.includes(name) ? CIK.Constant : CIK.Variable,
          insertText: name,
          detail: "pseudo-variable",
          documentation: { value: PSEUDO_DOCS[name] },
          sortText: "4_" + name,
        });
      }

      // Snippets: context sensitive, so they stay out of the way of the word
      // being typed.
      if (!/^\s*(?:#|')/.test(before)) {
        for (const s of SNIPPETS) {
          add({
            label: s.label,
            kind: CIK.Snippet,
            insertText: s.insert,
            insertTextRules:
              monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            detail: s.detail + " (snippet)",
            sortText: "5_" + s.label,
          });
        }
      }

      return { suggestions };
    },
  });

  // ──────────────────────────────────────────────────────────────────
  //  6. Hover provider
  // ──────────────────────────────────────────────────────────────────

  monaco.languages.registerHoverProvider(LANG, {
    provideHover(model, position) {
      const word = model.getWordAtPosition(position);
      if (!word) return null;
      const token = word.word;
      const hoverRange = new monaco.Range(
        position.lineNumber,
        word.startColumn,
        position.lineNumber,
        word.endColumn,
      );

      if (PSEUDO_DOCS[token]) {
        const kind = CONSTANTS.includes(token) ? "constant" : "keyword";
        return {
          range: hoverRange,
          contents: [
            { value: "```smalltalk\n" + token + "\n```" },
            { value: PSEUDO_DOCS[token] },
            { value: `_${kind}_` },
          ],
        };
      }

      if (CLASS_DOCS[token]) {
        return {
          range: hoverRange,
          contents: [
            { value: "```smalltalk\n" + token + "\n```" },
            { value: CLASS_DOCS[token] },
            { value: "_class_" },
          ],
        };
      }

      // Message selectors: a whole selector, or a bare keyword part of one.
      const doc = docForWord(token);
      if (doc) {
        const info = doc.info;
        const params = info.params.length
          ? info.params.map((p) => "`" + p + "`").join(", ")
          : "_none_";
        return {
          range: hoverRange,
          contents: [
            { value: "```smalltalk\n" + info.sig + "\n```" },
            { value: info.doc },
            { value: `Arguments: ${params}` },
          ],
        };
      }

      // A file-defined method or class.
      const sym = findSymbol(model, token);
      if (sym) {
        const contents = [{ value: "```smalltalk\n" + sym.detail + "\n```" }];
        if (sym.doc) contents.push({ value: sym.doc });
        contents.push({
          value: `_${sym.kind}${sym.args?.length ? ", arguments: " + sym.args.join(", ") : ""}_`,
        });
        return { range: hoverRange, contents };
      }

      // A local binding: show where it comes from.
      const binding = resolveBinding(model, position);
      if (binding && binding.declared && binding.declaration) {
        return {
          range: hoverRange,
          contents: [
            { value: "```smalltalk\n" + binding.name + "\n```" },
            { value: "Local variable declared in this scope." },
            { value: `_declared at line ${binding.declaration.line}_` },
          ],
        };
      }

      return null;
    },
  });

  // ──────────────────────────────────────────────────────────────────
  //  7. Definition provider
  // ──────────────────────────────────────────────────────────────────

  monaco.languages.registerDefinitionProvider(LANG, {
    provideDefinition(model, position) {
      // A local resolves to its own declaration, not the first textual match.
      const binding = resolveBinding(model, position);
      if (binding && binding.declared && binding.declaration) {
        const d = binding.declaration;
        return {
          uri: model.uri,
          range: new monaco.Range(d.line, d.startColumn, d.line, d.endColumn),
        };
      }

      const word = model.getWordAtPosition(position);
      if (!word) return null;
      const sym = findSymbol(model, word.word);
      if (sym) {
        return {
          uri: model.uri,
          range: new monaco.Range(
            sym.line,
            sym.col,
            sym.line,
            sym.col + sym.selector.length,
          ),
        };
      }
      return null;
    },
  });

  // ──────────────────────────────────────────────────────────────────
  //  8. References + document highlight
  // ──────────────────────────────────────────────────────────────────

  monaco.languages.registerReferenceProvider(LANG, {
    provideReferences(model, position) {
      const binding = resolveBinding(model, position);
      if (!binding) return null;
      return binding.occurrences.map((r) => ({
        uri: model.uri,
        range: new monaco.Range(r.line, r.startColumn, r.line, r.endColumn),
      }));
    },
  });

  monaco.languages.registerDocumentHighlightProvider(LANG, {
    provideDocumentHighlights(model, position) {
      const binding = resolveBinding(model, position);
      if (!binding) return null;
      return binding.occurrences.map((r) => ({
        range: new monaco.Range(r.line, r.startColumn, r.line, r.endColumn),
        kind: monaco.languages.DocumentHighlightKind.Text,
      }));
    },
  });

  // ──────────────────────────────────────────────────────────────────
  //  9. Rename provider (scope-aware)
  // ──────────────────────────────────────────────────────────────────

  monaco.languages.registerRenameProvider(LANG, {
    provideRenameEdits(model, position, newName) {
      const binding = resolveBinding(model, position);
      if (!binding || !binding.declared) return null;
      return {
        edits: binding.occurrences.map((r) => ({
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
        PSEUDO_DOCS[word.word] ||
        CLASS_DOCS[word.word] ||
        SELECTOR_DOCS[word.word]
      ) {
        return { rejectReason: "Cannot rename a built-in name." };
      }
      const binding = resolveBinding(model, position);
      if (!binding || !binding.declared) {
        return {
          rejectReason:
            "Cannot rename this element; it is not declared in this scope.",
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

  // ──────────────────────────────────────────────────────────────────
  //  10. Signature help provider
  // ──────────────────────────────────────────────────────────────────

  monaco.languages.registerSignatureHelpProvider(LANG, {
    signatureHelpTriggerCharacters: [":", " "],
    provideSignatureHelp(model, position) {
      const before = model.getValueInRange({
        startLineNumber: Math.max(1, position.lineNumber - 5),
        startColumn: 1,
        endLineNumber: position.lineNumber,
        endColumn: position.column,
      });

      // Match the keyword message being typed and highlight the keyword part
      // the cursor sits in.
      const help = selectorHelp(before);
      if (!help || !help.info.params.length) return null;
      const info = help.info;
      const activeParameter = Math.min(
        Math.max(help.active, 0),
        info.params.length - 1,
      );

      return {
        value: {
          signatures: [
            {
              label: info.sig,
              documentation: info.doc,
              parameters: info.params.map((p) => ({ label: p })),
            },
          ],
          activeSignature: 0,
          activeParameter,
        },
        dispose() {},
      };
    },
  });

  // ──────────────────────────────────────────────────────────────────
  //  11. Document symbol provider (outline)
  // ──────────────────────────────────────────────────────────────────

  monaco.languages.registerDocumentSymbolProvider(LANG, {
    provideDocumentSymbols(model) {
      const SK = monaco.languages.SymbolKind;
      const lines = model.getLinesContent();
      // The outline lists classes and methods; instance variables stay
      // available to hover and completion without cluttering it.
      const symbols = parseSymbols(model).filter((s) => s.kind !== "variable");

      return symbols.map((sym, index) => {
        const kind = sym.kind === "class" ? SK.Class : SK.Method;

        // A symbol's body runs until the next definition.
        const next = symbols[index + 1];
        const end = next ? Math.max(sym.line, next.line - 1) : lines.length;

        const selectionRange = new monaco.Range(
          sym.line,
          sym.col,
          sym.line,
          sym.col + sym.selector.length,
        );
        return {
          name: sym.name,
          detail: sym.args?.length ? sym.args.join(", ") : sym.kind,
          kind,
          range: new monaco.Range(
            sym.line,
            1,
            end,
            Math.max(1, model.getLineLength(end) + 1),
          ),
          selectionRange,
        };
      });
    },
  });

  // ──────────────────────────────────────────────────────────────────
  //  12. Folding range provider
  // ──────────────────────────────────────────────────────────────────

  monaco.languages.registerFoldingRangeProvider(LANG, {
    provideFoldingRanges(model) {
      const lines = model.getLinesContent();
      const ranges: any[] = [];

      // Bracket pairs: blocks `[ ]`, grouping `( )` and literals `{ }`.
      const stack: { char: string; line: number }[] = [];
      const pairs: Record<string, string> = { "]": "[", ")": "(", "}": "{" };
      for (let i = 0; i < lines.length; i++) {
        const code = codeOf(lines[i]);
        for (const ch of code) {
          if (ch === "[" || ch === "(" || ch === "{") {
            stack.push({ char: ch, line: i });
          } else if (ch === "]" || ch === ")" || ch === "}") {
            const open = stack.pop();
            if (open && open.char === pairs[ch] && i > open.line) {
              ranges.push({
                start: open.line + 1,
                end: i + 1,
                kind: monaco.languages.FoldingRangeKind.Region,
              });
            }
          }
        }
      }

      // Multi-line comments delimited by double quotes. Quotes inside string
      // literals are characters, not comment delimiters.
      let commentStart: number | null = null;
      for (let i = 0; i < lines.length; i++) {
        const withoutStrings = lines[i].replace(/'(?:[^']|'')*'/g, "");
        const quotes = (withoutStrings.match(/"/g) ?? []).length;
        if (commentStart === null) {
          if (quotes % 2 === 1) commentStart = i;
        } else if (quotes % 2 === 1) {
          if (i > commentStart) {
            ranges.push({
              start: commentStart + 1,
              end: i + 1,
              kind: monaco.languages.FoldingRangeKind.Comment,
            });
          }
          commentStart = null;
        }
      }

      return ranges;
    },
  });
};
