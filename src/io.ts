import type * as Monaco from "monaco-editor";

/**
 * Io language support for Monaco Editor.
 *
 * Io has no keywords: every expression is a message send, and control
 * structures (`if`, `for`, `while`, `foreach`, ...) are ordinary methods on
 * `Object`. Syntax highlighting therefore colours message names, prototype
 * names and the assign/message operators rather than a keyword list.
 */
export default (monaco: typeof Monaco) => {
  const LANG = "io";

  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  // ──────────────────────────────────────────────────────────────────
  //  Language knowledge
  // ──────────────────────────────────────────────────────────────────

  const PROTO_DOCS: Record<string, string> = {
    Object:
      "The root proto. All other protos clone from Object; it provides core slot management, message dispatch, introspection and control flow primitives.",
    List: "A mutable, ordered collection of values indexed by integer position.",
    Map: "A mutable dictionary mapping Sequence keys to arbitrary values.",
    Sequence:
      "An ordered, homogeneous collection of bytes or numbers. Strings are Sequences with a character encoding.",
    MutableSequence: "A Sequence whose contents can be modified in place.",
    Symbol:
      "An immutable Sequence. String literals written in source code are Symbols.",
    Number:
      "A double-precision floating-point value. All numeric literals are Numbers.",
    Block:
      "An anonymous function (method or block) that captures messages and arguments. Activate it by sending it a message.",
    Call:
      "Stores the slots related to a block activation: sender, message, target and slotContext.",
    CFunction: "A wrapper around a C function exposed to Io as an activatable slot.",
    Coroutine:
      "A lightweight cooperative thread, represented as a chain of evaluation frames.",
    Scheduler: "Io's coroutine scheduler, a simple first-in-first-out queue.",
    Date: "An absolute point in time, represented as seconds since the epoch.",
    Duration: "A container for a duration of time.",
    File: "A handle to a file on disk. Supports reading, writing, seeking and metadata queries.",
    Directory:
      "A handle to a directory on disk. Lists contents, creates subdirectories and walks file trees.",
    Path: "Path manipulation: joining, splitting, absolute/relative conversion and tilde expansion.",
    System:
      "Process-level operations: command-line arguments, environment variables, platform info and exit.",
    Message: "A parsed message in Io's AST: a name, argument messages and a result cache.",
    Error:
      "Error-handling helpers for returning error values from methods instead of raising exceptions.",
    Exception:
      "Used for raising exceptions; instances hold exception-related info. Catch with try and catch.",
    Compiler: "Contains methods related to compiling code.",
    Collector:
      "The garbage collector: an incremental, non-moving, generational tri-colour mark-sweep.",
    Debugger: "Contains methods related to the IoVM debugger.",
    Importer: "A simple search-path based auto-importer.",
    FileImporter: "An Importer for local source files.",
    Vector: "A Sequence whose item type is a numeric vector type (float32, ...).",
    Sandbox: "Runs Io code in an isolated child state with restricted resource limits.",
    Continuation: "A first-class continuation captured by callcc.",
    WeakLink:
      "Holds a reference to an object without preventing the garbage collector from collecting it.",
    Profiler: "A sampling profiler for timing message execution.",
    Tag: "Per-type vtable shared by every IoObject of a given primitive class.",
    State: "High-performance iterative evaluator with frame pooling and computed gotos.",
    EvalFrame: "Heap-allocated frame state machine used by the iterative evaluator.",
    UnitTest: "An object for organising and running unit tests validated by assertions.",
    TestRunner: "Runs the tests collected by UnitTests and TestSuites.",
    DirectoryCollector: "Collects UnitTests defined in *Test.io files within a directory.",
    FileCollector: "Collects UnitTests defined in the current file.",
    OperatorTable: "The table of operators used to parse expressions.",
    // Singletons
    Lobby: "The root object of the Io namespace (there are no globals).",
    Protos: "The Protos object holding the core protos.",
    Core: "The Core object containing the primitive prototypes.",
    true: "The true singleton — Io's representation of boolean truth.",
    false: "The false singleton — Io's representation of boolean falsity.",
    nil: "A singleton used as a placeholder and to mean false in conditionals.",
  };

  const PROTOS = Object.keys(PROTO_DOCS).filter(
    (name) => !["true", "false", "nil"].includes(name),
  );

  const KEYWORDS = [
    "and",
    "or",
    "return",
    "self",
    "super",
    "resend",
    "call",
    "thisContext",
    "thisLocalContext",
    "thisMessage",
    "break",
    "continue",
    "yield",
  ];

  const CONSTANTS = ["true", "false", "nil"];

  // Control structures are ordinary messages in Io, but colouring them
  // distinctly makes the message-based flow read like it does in other
  // languages.
  const CONTROL = [
    "if",
    "ifTrue",
    "ifFalse",
    "ifNil",
    "ifNonNil",
    "while",
    "for",
    "loop",
    "foreach",
    "foreachSlot",
    "switch",
    "try",
    "return",
    "break",
    "continue",
    "yield",
    "wait",
    "method",
    "block",
  ];

  type DocEntry = { sig?: string; doc: string };

  const MEMBER_DOCS: Record<string, DocEntry> = {
    // ── Object: control flow (plain keys = inherited by every proto) ──
    if: {
      sig: "if(condition, trueMessage[, falseMessage])",
      doc: "Evaluates trueMessage when condition is not nil or false, otherwise the optional falseMessage. Returns the result of the evaluated message.",
    },
    ifTrue: {
      sig: "condition ifTrue(message)",
      doc: "Evaluates message when the receiver is true; returns nil otherwise.",
    },
    ifFalse: {
      sig: "condition ifFalse(message)",
      doc: "Evaluates message when the receiver is false or nil; returns nil otherwise.",
    },
    ifNil: {
      sig: "value ifNil(message)",
      doc: "Evaluates message when the receiver is nil.",
    },
    ifNonNil: {
      sig: "value ifNonNil(message)",
      doc: "Evaluates message when the receiver is not nil.",
    },
    while: {
      sig: "while(condition, message)",
      doc: "Repeatedly evaluates message while condition evaluates to true.",
    },
    for: {
      sig: "for(name, start, end[, step], message)",
      doc: "Loops from start to end inclusive, binding name to the current value and evaluating message. Supports break and continue.",
    },
    loop: {
      sig: "loop(message)",
      doc: "Keeps evaluating message until a break.",
    },
    switch: {
      sig: "value switch(match1, result1, match2, result2, ...[, defaultResult])",
      doc: "Evaluates the result paired with the match equal to the receiver, or the final unpaired default.",
    },
    method: {
      sig: "method(argName1, ..., body)",
      doc: "Creates a method. Locals' proto and self slot are set to the message target.",
    },
    block: {
      sig: "block(argName1, ..., body)",
      doc: "Creates a block. Locals' proto and self slot are set to the context where the block was created (lexical scope).",
    },
    clone: {
      sig: "object clone",
      doc: "Returns a clone of the receiver: an empty object whose proto list contains the receiver. Calls init if present.",
    },
    do: {
      sig: "object do(message)",
      doc: "Evaluates message in the context of the receiver (sets self). Returns self.",
    },
    send: {
      sig: "object send(messageName, arg1, ...)",
      doc: "Sends messageName with the given arguments to the receiver.",
    },
    getSlot: {
      sig: "object getSlot(slotName)",
      doc: "Returns the value of the named slot without activating it, following the proto chain; nil if absent.",
    },
    getLocalSlot: {
      sig: "object getLocalSlot(slotName)",
      doc: "Returns the value of the named slot on the receiver only (no proto lookup).",
    },
    setSlot: {
      sig: "object setSlot(slotName, value)",
      doc: "Sets the slot named slotName on the receiver to value. Returns value.",
    },
    newSlot: {
      sig: "object newSlot(slotName, value)",
      doc: "Creates a getter and setter for the slot and sets its default value. Returns self.",
    },
    updateSlot: {
      sig: "object updateSlot(slotName, value)",
      doc: "Like setSlot, but raises an error if the slot does not already exist in the lookup path.",
    },
    removeSlot: {
      sig: "object removeSlot(slotName)",
      doc: "Removes the slot from the receiver if it exists. Returns self.",
    },
    hasSlot: {
      sig: "object hasSlot(name)",
      doc: "Returns true if the slot is found somewhere in the inheritance chain (including the receiver).",
    },
    slotNames: {
      sig: "object slotNames",
      doc: "Returns a list of the names of the receiver's slots (but not its protos).",
    },
    protos: {
      sig: "object protos",
      doc: "Returns a copy of the receiver's proto list.",
    },
    appendProto: {
      sig: "object appendProto(anObject)",
      doc: "Appends anObject to the receiver's proto list. Returns self.",
    },
    prependProto: {
      sig: "object prependProto(anObject)",
      doc: "Prepends anObject to the receiver's proto list. Returns self.",
    },
    isKindOf: {
      sig: "object isKindOf(anObject)",
      doc: "Returns true if anObject is in the receiver's ancestors.",
    },
    type: {
      sig: "object type",
      doc: "Returns a string with the name of the receiver's type (List, Number, Sequence, ...).",
    },
    print: {
      sig: "object print",
      doc: "Prints a string representation of the object. Returns nil.",
    },
    println: {
      sig: "object println",
      doc: "Same as print, but also prints a newline. Returns self.",
    },
    write: {
      sig: "write(arg1, arg2, ...)",
      doc: "Sends a print message to the evaluated result of each argument. Returns nil.",
    },
    writeln: {
      sig: "writeln(arg1, arg2, ...)",
      doc: "Same as write, but also writes a newline. Returns nil.",
    },
    asString: {
      sig: "object asString",
      doc: "Returns a string representation of the receiver.",
    },
    doString: {
      sig: "object doString(aString)",
      doc: "Evaluates the given source string in the context of the receiver. Returns the result.",
    },
    doFile: {
      sig: "object doFile(pathString)",
      doc: "Evaluates the file in the context of the receiver. Returns the result.",
    },
    doMessage: {
      sig: "object doMessage(aMessage[, context])",
      doc: "Evaluates the message object in the context of the receiver. Returns the result.",
    },
    try: {
      sig: "try(code)",
      doc: "Executes code, catching exceptions. Returns the exception, or nil if none was raised.",
    },
    wait: {
      sig: "wait(seconds)",
      doc: "Pauses the current coroutine for at least the given number of seconds.",
    },
    yield: {
      sig: "yield",
      doc: "Yields to another coroutine. Does nothing if the yielding queue is empty.",
    },
    perform: {
      sig: "object perform(methodName, arg1, ...)",
      doc: "Performs the named method with the supplied arguments.",
    },

    // ── List ──
    "List.append": {
      sig: "list append(anObject1, ...)",
      doc: "Appends the arguments to the end of the list. Returns self.",
    },
    "List.appendSeq": {
      sig: "list appendSeq(aList, ...)",
      doc: "Adds the items in the argument lists to the receiver. Returns self.",
    },
    "List.at": {
      sig: "list at(index)",
      doc: "Returns the value at index, or nil if the index is out of bounds.",
    },
    "List.atPut": {
      sig: "list atPut(index, anObject)",
      doc: "Replaces the value at index. Raises an exception if the index is out of bounds. Returns self.",
    },
    "List.atInsert": {
      sig: "list atInsert(index, anObject)",
      doc: "Inserts anObject at index, shifting the following items up. Returns self.",
    },
    "List.size": { sig: "list size", doc: "Returns the number of items in the list." },
    "List.first": {
      sig: "list first([size])",
      doc: "Returns the first item (or the first size items), or nil when empty.",
    },
    "List.last": {
      sig: "list last([size])",
      doc: "Returns the last item (or the last size items), or nil when empty.",
    },
    "List.foreach": {
      sig: "list foreach([index,] value, message)",
      doc: "Loops over the values, binding index and value and evaluating message for each.",
    },
    "List.map": {
      sig: "list map([index,] value, message)",
      doc: "Returns a new list of the results of applying message to each value. Use mapInPlace to mutate.",
    },
    "List.select": {
      sig: "list select([index,] value, message)",
      doc: "Returns a new list of the values for which message evaluates to non-nil. Use selectInPlace to mutate.",
    },
    "List.detect": {
      sig: "list detect([index,] value, message)",
      doc: "Returns the first value for which message evaluates to non-nil.",
    },
    "List.reduce": {
      sig: "list reduce(message[, initialValue])",
      doc: "Combines the values from the left, using the head as the initial value when none is given.",
    },
    "List.sort": { sig: "list sort", doc: "Returns a new list with the items sorted." },
    "List.sortInPlace": {
      sig: "list sortInPlace([expression])",
      doc: "Sorts the list in place, optionally by the result of expression on each item. Returns self.",
    },
    "List.sortBy": {
      sig: "list sortBy(aBlock)",
      doc: "Returns a new list sorted using aBlock as the comparison function.",
    },
    "List.join": {
      sig: "list join([separator])",
      doc: "Concatenates the items, placing separator between them. Returns a Sequence.",
    },
    "List.reverse": {
      sig: "list reverse",
      doc: "Returns a copy of the list with the order of the items reversed.",
    },
    "List.remove": {
      sig: "list remove(anObject, ...)",
      doc: "Removes all occurrences of the arguments from the list. Returns self.",
    },
    "List.removeAt": {
      sig: "list removeAt(index)",
      doc: "Removes and returns the item at index. Raises an exception if out of bounds.",
    },
    "List.pop": { sig: "list pop", doc: "Removes and returns the last item, or nil when empty." },
    "List.push": { sig: "list push(anObject, ...)", doc: "Same as append. Returns self." },
    "List.prepend": {
      sig: "list prepend(anObject, ...)",
      doc: "Inserts the values at the beginning of the list. Returns self.",
    },
    "List.contains": {
      sig: "list contains(anObject)",
      doc: "Returns true if the receiver contains anObject.",
    },
    "List.indexOf": {
      sig: "list indexOf(anObject)",
      doc: "Returns the index of the first occurrence, or nil if absent.",
    },
    "List.empty": { sig: "list empty", doc: "Removes all items from the receiver." },
    "List.rest": {
      sig: "list rest",
      doc: "Returns a copy of the list with the first element removed.",
    },
    "List.unique": {
      sig: "list unique",
      doc: "Returns a new list containing the values without duplicates.",
    },
    "List.union": {
      sig: "list union(aList)",
      doc: "Returns a new list containing the receiver's items plus the items only in aList.",
    },
    "List.intersect": {
      sig: "list intersect(aList)",
      doc: "Returns a new list containing the values common to both lists.",
    },
    "List.with": {
      sig: "List with(anObject, ...)",
      doc: "Returns a new List containing the arguments.",
    },

    // ── Sequence / Symbol ──
    "Sequence.size": {
      sig: "sequence size",
      doc: "Returns the length in items of the receiver. For a string, the number of characters.",
    },
    "Sequence.at": {
      sig: "sequence at(index)",
      doc: "Returns the value (the character code, for strings) at index, or nil if out of bounds.",
    },
    "Sequence.asMutable": {
      sig: "symbol asMutable",
      doc: "Returns a mutable copy of the receiver. Mutating methods only work on mutable Sequences.",
    },
    "Sequence.asNumber": {
      sig: "sequence asNumber",
      doc: "Returns the receiver converted to a number, or nan if it cannot be parsed.",
    },
    "Sequence.uppercase": {
      sig: "sequence uppercase",
      doc: "Makes all characters of the receiver uppercase, in place. Returns self.",
    },
    "Sequence.lowercase": {
      sig: "sequence lowercase",
      doc: "Makes all characters of the receiver lowercase, in place. Returns self.",
    },
    "Sequence.asUppercase": {
      sig: "sequence asUppercase",
      doc: "Returns a symbol with the receiver made uppercase.",
    },
    "Sequence.asLowercase": {
      sig: "sequence asLowercase",
      doc: "Returns a symbol with the receiver made lowercase.",
    },
    "Sequence.strip": {
      sig: "sequence strip([characters])",
      doc: "Trims whitespace (or the given characters) from both ends. Returns self.",
    },
    "Sequence.containsSeq": {
      sig: "sequence containsSeq(subsequence)",
      doc: "Returns true if the receiver contains the subsequence.",
    },
    "Sequence.findSeq": {
      sig: "sequence findSeq(subsequence[, startIndex])",
      doc: "Returns the index of the first occurrence, or nil.",
    },
    "Sequence.replaceSeq": {
      sig: "sequence replaceSeq(aSequence, anotherSequence)",
      doc: "Replaces all occurrences in the receiver. Returns self.",
    },
    "Sequence.split": {
      sig: "sequence split([separators...])",
      doc: "Returns a list of the sub-sequences divided by the given separators (whitespace when none are given).",
    },
    "Sequence.splitNoEmpties": {
      sig: "sequence splitNoEmpties([separators...])",
      doc: "Like split, but omits empty sub-sequences.",
    },
    "Sequence.join": {
      sig: "sequence join([separator])",
      doc: "Returns a Sequence of the concatenated items with separator between them.",
    },
    "Sequence.interpolate": {
      sig: 'sequence interpolate([context])',
      doc: "Returns a copy with every #{expression} replaced by the expression evaluated in the context.",
    },
    "Sequence.exSlice": {
      sig: "sequence exSlice(start[, end])",
      doc: "Returns the subset from start (inclusive) to end (exclusive). Negative indexes count from the end.",
    },
    "Sequence.beginsWithSeq": {
      sig: "sequence beginsWithSeq(aSequence)",
      doc: "Returns true if the receiver starts with aSequence.",
    },
    "Sequence.endsWithSeq": {
      sig: "sequence endsWithSeq(aSequence)",
      doc: "Returns true if the receiver ends with aSequence.",
    },
    "Sequence.empty": {
      sig: "sequence empty",
      doc: "Sets all bytes to zero and the length to zero. Returns self.",
    },
    "Sequence.repeated": {
      sig: "sequence repeated(n)",
      doc: "Returns a new sequence containing the receiver repeated n times.",
    },
    "Sequence.asSymbol": {
      sig: "sequence asSymbol",
      doc: "Returns an immutable Sequence (a Symbol) version of the receiver.",
    },
    "Sequence.asJson": {
      sig: "sequence asJson",
      doc: "Converts to a string that represents the contents in JSON-compliant form.",
    },
    "Sequence.parseJson": {
      sig: "sequence parseJson",
      doc: "Interprets the receiver as JSON and returns a Map.",
    },
    "Sequence.asFile": {
      sig: "sequence asFile",
      doc: "Returns a new File object with the receiver as its path.",
    },

    // ── Number ──
    "Number.abs": { sig: "number abs", doc: "Returns the absolute value of the receiver." },
    "Number.sqrt": { sig: "number sqrt", doc: "Returns the square root of the receiver." },
    "Number.squared": { sig: "number squared", doc: "Returns the square of the receiver." },
    "Number.cubed": { sig: "number cubed", doc: "Returns the cube of the receiver." },
    "Number.pow": {
      sig: "number pow(aNumber)",
      doc: "Returns the receiver raised to the aNumber power.",
    },
    "Number.log": {
      sig: "number log([base])",
      doc: "Returns the logarithm of the receiver in the given base (e by default).",
    },
    "Number.log10": { sig: "number log10", doc: "Returns the base 10 logarithm of the receiver." },
    "Number.log2": { sig: "number log2", doc: "Returns the base 2 logarithm of the receiver." },
    "Number.round": {
      sig: "number round",
      doc: "Rounds the receiver to the nearest integer.",
    },
    "Number.ceil": { sig: "number ceil", doc: "Rounds the receiver up to the nearest integer." },
    "Number.floor": {
      sig: "number floor",
      doc: "Rounds the receiver down to the nearest integer.",
    },
    "Number.min": {
      sig: "number min(aNumber)",
      doc: "Returns the lesser of the receiver and aNumber.",
    },
    "Number.max": {
      sig: "number max(aNumber)",
      doc: "Returns the greater of the receiver and aNumber.",
    },
    "Number.clip": {
      sig: "number clip(low, high)",
      doc: "Clamps the receiver between low and high.",
    },
    "Number.between": {
      sig: "number between(aNumber1, aNumber2)",
      doc: "Returns true if the receiver is between or equal to the two bounds.",
    },
    "Number.isEven": {
      sig: "number isEven",
      doc: "Returns true if the integer form of the receiver is even.",
    },
    "Number.isOdd": {
      sig: "number isOdd",
      doc: "Returns true if the integer form of the receiver is odd.",
    },
    "Number.asString": {
      sig: "number asString([integerDigits, fractionDigits])",
      doc: "Returns a string representation of the receiver, optionally with fixed digits.",
    },
    "Number.asHex": { sig: "number asHex", doc: "Returns the number as hex digits inside a string." },
    "Number.asBinary": {
      sig: "number asBinary",
      doc: "Returns the number as binary digits inside a string.",
    },
    "Number.repeat": {
      sig: "number repeat([index,] message)",
      doc: "Evaluates message a number of times equal to the receiver's integer value. Faster than for/while.",
    },
    "Number.toBase": {
      sig: "number toBase(base)",
      doc: "Returns the number in another base as a string.",
    },
    "Number.asCharacter": {
      sig: "number asCharacter",
      doc: "Returns a string containing the character whose value is the receiver.",
    },
    "Number.pi": { sig: "Number pi", doc: "The constant pi." },
    "Number.e": { sig: "Number e", doc: "Euler's number." },
    "Number.inf": { sig: "Number inf", doc: "The infinity constant." },
    "Number.nan": { sig: "Number nan", doc: "The not-a-number constant." },

    // ── Map ──
    "Map.at": {
      sig: "map at(key[, defaultValue])",
      doc: "Returns the value for key; nil (or defaultValue) if the key is absent.",
    },
    "Map.atPut": {
      sig: "map atPut(key, value)",
      doc: "Inserts or sets value at key. Returns self.",
    },
    "Map.atIfAbsentPut": {
      sig: "map atIfAbsentPut(key, value)",
      doc: "Returns the existing value for key, or inserts and returns value.",
    },
    "Map.hasKey": {
      sig: "map hasKey(key)",
      doc: "Returns true if the key is present.",
    },
    "Map.keys": { sig: "map keys", doc: "Returns a List of the map's keys." },
    "Map.values": { sig: "map values", doc: "Returns a List of the map's values." },
    "Map.size": { sig: "map size", doc: "Returns the number of key/value pairs." },
    "Map.foreach": {
      sig: "map foreach([key,] value, message)",
      doc: "Iterates over the key/value pairs, evaluating message for each.",
    },
    "Map.removeAt": {
      sig: "map removeAt(key)",
      doc: "Removes the key if present. Returns self.",
    },
    "Map.empty": { sig: "map empty", doc: "Removes all keys from the map. Returns self." },
    "Map.with": {
      sig: "Map with(key1, value1, key2, value2, ...)",
      doc: "Returns a new map containing the given keys and values.",
    },
    "Map.asJson": { sig: "map asJson", doc: "Returns a JSON-compliant string representation." },
    "Map.asObject": {
      sig: "map asObject",
      doc: "Returns a new Object whose slots are the map's pairs.",
    },

    // ── Block / Call ──
    "Block.call": {
      sig: "block call(arg0, arg1, ...)",
      doc: "Activates the block with the provided arguments.",
    },
    "Block.callWithArgList": {
      sig: "block callWithArgList(aList)",
      doc: "Activates the block with the given argument list.",
    },
    "Block.code": {
      sig: "block code",
      doc: "Returns a string containing the decompiled code of the block.",
    },
    "Block.message": { sig: "block message", doc: "Returns the root message of the block." },
    "Block.argumentNames": {
      sig: "block argumentNames",
      doc: "Returns a list of the block's argument names.",
    },
    "Block.performOn": {
      sig: "block performOn(anObject[, locals, message, slotContext])",
      doc: "Activates the block in the target context of anObject. Returns the result.",
    },
    "Block.scope": {
      sig: "block scope",
      doc: "Returns the scope used when the block is activated, or nil.",
    },
    "Call.sender": { sig: "call sender", doc: "The locals object of the caller." },
    "Call.message": { sig: "call message", doc: "The message used to call the block." },
    "Call.activated": { sig: "call activated", doc: "The activated block." },
    "Call.slotContext": { sig: "call slotContext", doc: "The context in which the slot was found." },
    "Call.target": { sig: "call target", doc: "The current object (the message target)." },
    "Call.evalArgAt": {
      sig: "call evalArgAt(index)",
      doc: "Evaluates and returns the argument at index in the caller's context.",
    },

    // ── File / Directory / Path ──
    "File.with": { sig: 'File with(path)', doc: "Returns a new File object with the given path." },
    "File.openForReading": {
      sig: "file openForReading([path])",
      doc: "Sets the mode to read and opens the file. Returns self or raises a File exception.",
    },
    "File.openForUpdating": {
      sig: "file openForUpdating([path])",
      doc: "Sets the mode to update (read/write) and opens the file. Returns self.",
    },
    "File.openForAppending": {
      sig: "file openForAppending([path])",
      doc: "Sets the mode to append and opens the file. Returns self.",
    },
    "File.contents": {
      sig: "file contents",
      doc: "Returns the whole contents of the file as a mutable Sequence of bytes.",
    },
    "File.readLine": {
      sig: "file readLine",
      doc: "Reads the next line without the newline, or nil at end of file.",
    },
    "File.readLines": {
      sig: "file readLines",
      doc: "Returns a list containing all lines in the file.",
    },
    "File.write": {
      sig: "file write(aSequence, ...)",
      doc: "Writes the arguments to the file. Returns self.",
    },
    "File.close": { sig: "file close", doc: "Closes the file if open. Returns self." },
    "File.remove": { sig: "file remove", doc: "Removes the file. Returns self." },
    "File.exists": {
      sig: "file exists([path])",
      doc: "Returns true if the path exists.",
    },
    "File.size": { sig: "file size", doc: "Returns the file size in bytes." },
    "File.name": { sig: "file name", doc: "Returns the last path component of the file path." },
    "File.foreachLine": {
      sig: "file foreachLine([lineNumber,] line, message)",
      doc: "Evaluates message for each line of the file.",
    },
    "File.flush": {
      sig: "file flush",
      doc: "Forces any buffered data to be written to disk. Returns self.",
    },
    "Directory.with": {
      sig: "Directory with(path)",
      doc: "Returns a new Directory object for the given path.",
    },
    "Directory.items": {
      sig: "directory items",
      doc: "Returns a list of File and Directory objects for the directory's contents.",
    },
    "Directory.files": {
      sig: "directory files",
      doc: "Returns a list of File objects in the directory (excluding subdirectories).",
    },
    "Directory.fileNames": {
      sig: "directory fileNames",
      doc: "Returns a list of the file names in the directory.",
    },
    "Directory.create": {
      sig: "directory create",
      doc: "Creates the directory if it does not exist. Returns self, or nil on failure.",
    },
    "Directory.remove": { sig: "directory remove", doc: "Removes the directory." },
    "Directory.walk": {
      sig: "directory walk(callback)",
      doc: "Recursively walks the directory, calling the callback on each item.",
    },
    "Directory.currentWorkingDirectory": {
      sig: "Directory currentWorkingDirectory",
      doc: "Returns the current working directory path.",
    },
    "Path.with": {
      sig: "Path with(aSequence)",
      doc: "Returns a new Path object for the given sequence.",
    },
    "Path.absolute": {
      sig: "path absolute",
      doc: "Returns an absolute version of the path.",
    },

    // ── System / Date / Duration ──
    "System.args": {
      sig: "System args",
      doc: "Returns the list of command-line argument strings the program was run with.",
    },
    "System.exit": {
      sig: "System exit([code])",
      doc: "Shuts down the IoState and returns control to the calling program.",
    },
    "System.getEnvironmentVariable": {
      sig: "System getEnvironmentVariable(name)",
      doc: "Returns the value of an environment variable as a string.",
    },
    "System.setEnvironmentVariable": {
      sig: "System setEnvironmentVariable(key, value)",
      doc: "Sets an environment variable.",
    },
    "System.sleep": {
      sig: "System sleep(seconds)",
      doc: "Performs a blocking sleep for the given number of seconds.",
    },
    "System.platform": {
      sig: "System platform",
      doc: "Returns a string description of the platform.",
    },
    "System.version": { sig: "System version", doc: "Returns the Io version number." },
    "System.launchPath": {
      sig: "System launchPath",
      doc: "Returns the path of the launch file (or the working directory).",
    },
    "Date.now": {
      sig: "Date now",
      doc: "Sets the receiver to the current date and time. Returns self.",
    },
    "Date.today": {
      sig: "Date today",
      doc: "Sets the receiver to the current date with no time information.",
    },
    "Date.fromNumber": {
      sig: "date fromNumber(seconds)",
      doc: "Sets the receiver to the given number of seconds since 1970. Returns self.",
    },
    "Date.asNumber": {
      sig: "date asNumber",
      doc: "Returns the date as seconds since 1970 UTC.",
    },
    "Date.asString": {
      sig: "date asString([format])",
      doc: "Returns a string representation using ANSI C date formatting rules.",
    },
    "Date.secondsToRun": {
      sig: "Date secondsToRun(expression)",
      doc: "Evaluates the message and returns the number of seconds it took.",
    },
    "Duration.asNumber": {
      sig: "duration asNumber",
      doc: "Returns a number representation, where 1 equals one second.",
    },
    "Duration.totalSeconds": {
      sig: "duration totalSeconds",
      doc: "Same as asNumber.",
    },

    // ── Coroutine / Scheduler / Exception / Message ──
    "Coroutine.currentCoroutine": {
      sig: "Coroutine currentCoroutine",
      doc: "Returns the currently running coroutine in the Io state.",
    },
    "Coroutine.resume": {
      sig: "coroutine resume",
      doc: "Yields to the receiver, running it if it is not running yet. Returns self.",
    },
    "Coroutine.yield": {
      sig: "coroutine yield",
      doc: "Yields to another coroutine in the yielding queue.",
    },
    "Coroutine.callStack": {
      sig: "coroutine callStack",
      doc: "Returns a list of Call objects for the coroutine.",
    },
    "Coroutine.backTraceString": {
      sig: "coroutine backTraceString",
      doc: "Returns a formatted call stack, including exception info if any.",
    },
    "Scheduler.currentCoroutine": {
      sig: "Scheduler currentCoroutine",
      doc: "Returns the currently running coroutine.",
    },
    "Scheduler.yieldingCoros": {
      sig: "Scheduler yieldingCoros",
      doc: "The list of yielding coroutine objects.",
    },
    "Exception.raise": {
      sig: 'exception raise(error[, nestedException])',
      doc: "Raises an exception with the specified error message.",
    },
    "Exception.catch": {
      sig: "exception catch(exceptionProto)",
      doc: "Catches an exception with the specified prototype. Returns the exception if it does not match, nil if it does.",
    },
    "Exception.pass": {
      sig: "exception pass",
      doc: "Passes the exception up to the next outer exception handler.",
    },
    "Exception.showStack": {
      sig: "exception showStack",
      doc: "Prints the exception and the related stack trace.",
    },
    "Exception.caughtMessage": {
      sig: "exception caughtMessage",
      doc: "Returns the message object associated with the exception.",
    },
    "Message.name": { sig: "message name", doc: "Returns the name of the message." },
    "Message.arguments": {
      sig: "message arguments",
      doc: "Returns a list of the message objects that act as the receiver's arguments.",
    },
    "Message.argAt": {
      sig: "message argAt(index)",
      doc: "Returns the Message object for the argument at index, or nil.",
    },
    "Message.argCount": {
      sig: "message argCount",
      doc: "Returns the number of arguments the message has.",
    },
    "Message.next": {
      sig: "message next",
      doc: "Returns the next message in the chain, or nil.",
    },
    "Message.code": {
      sig: "message code",
      doc: "Returns a string containing the decompiled code of the message.",
    },
    "Message.fromString": {
      sig: "Message fromString(aString)",
      doc: "Returns a new Message object for the compiled (but not executed) result of aString.",
    },
  };

  const PROTO_METHODS: Record<string, string[]> = {
    Object: [
      "==", "!=", "?", "!", "and", "or", "not", "..",
      "appendProto", "prependProto", "removeProto", "removeAllProtos",
      "ancestors", "ancestorWithSlot", "hasProto", "hasSlot", "hasLocalSlot",
      "getSlot", "getLocalSlot", "setSlot", "newSlot", "updateSlot", "removeSlot",
      "slotNames", "slotValues", "slotSummary", "protos", "proto", "setProto",
      "setProtos", "clone", "cloneWithoutInit", "shallowCopy", "become",
      "asString", "asSimpleString", "print", "println", "write", "writeln",
      "type", "uniqueId", "uniqueHexId", "compare", "isIdenticalTo", "isKindOf",
      "isNil", "isTrue", "isActivatable", "memorySize", "serialized",
      "do", "doMessage", "doString", "doFile", "doRelativeFile", "relativeDoFile",
      "launchFile", "lexicalDo", "perform", "performWithArgList", "message",
      "method", "block", "inlineMethod", "lazySlot", "if", "ifTrue", "ifFalse",
      "ifNil", "ifNonNil", "ifNilEval", "ifNonNilEval", "while", "for", "loop",
      "foreach", "foreachSlot", "switch", "break", "continue", "return",
      "returnIfNonNil", "returnIfError", "try", "raiseIfError", "isError",
      "withHandler", "wait", "yield", "pause", "coroDo", "coroFor", "coroWith",
      "asyncSend", "futureSend", "@", "@@", "actorRun", "actorProcessQueue",
      "addTrait", "forward", "resend", "super", "self", "thisContext",
      "thisLocalContext", "thisMessage", "stopStatus", "markClean", "compact",
      "block", "callcc", "currentCoro", "coroutine",
    ],
    List: [
      "append", "appendIfAbsent", "appendSeq", "prepend", "push", "at", "atPut",
      "atInsert", "insertAt", "insertAfter", "insertBefore", "remove", "removeAt",
      "removeFirst", "removeLast", "removeSeq", "pop", "first", "last", "rest",
      "second", "size", "empty", "copy", "itemCopy", "capacity", "preallocateToSize",
      "setSize", "contains", "containsAll", "containsAny", "containsIdenticalTo",
      "indexOf", "detect", "foreach", "reverseForeach", "map", "mapInPlace",
      "select", "selectInPlace", "reduce", "reverseReduce", "sum", "average",
      "sort", "sortInPlace", "sortBy", "sortInPlaceBy", "reverse", "reverseInPlace",
      "flatten", "unique", "uniqueCount", "union", "intersect", "difference",
      "join", "groupBy", "asJson", "asMap", "asMessage", "with", "swapIndices",
      "slice", "sliceInPlace", "cursor", "asEncodedList",
    ],
    Map: [
      "at", "atPut", "atIfAbsentPut", "hasKey", "hasValue", "keys", "values",
      "size", "empty", "foreach", "map", "select", "detect", "removeAt", "merge",
      "mergeInPlace", "reverseMap", "asList", "asObject", "asJson", "isEmpty",
      "isNotEmpty", "with",
    ],
    Sequence: [
      "size", "sizeInBytes", "at", "atPut", "append", "appendSeq", "prependSeq",
      "clear", "empty", "copy", "itemCopy", "itemType", "itemSize", "encoding",
      "setItemType", "setEncoding", "convertToItemType", "asMutable", "asSymbol",
      "asNumber", "asList", "asFile", "asJson", "parseJson", "asUTF8", "asUCS2",
      "asUCS4", "asFixedSizeType", "asBase64", "fromBase64", "asHex",
      "asBinaryUnsignedInteger", "asBinarySignedInteger", "asBinaryNumber",
      "uppercase", "lowercase", "asUppercase", "asLowercase", "capitalize",
      "makeFirstCharacterUppercase", "makeFirstCharacterLowercase",
      "strip", "lstrip", "rstrip", "contains", "containsSeq", "containsAnyCaseSeq",
      "beginsWithSeq", "endsWithSeq", "findSeq", "findSeqs", "findNthSeq",
      "reverseFindSeq", "beforeSeq", "afterSeq", "betweenSeq", "slicesBetween",
      "replaceSeq", "replaceFirstSeq", "replaceMap", "occurrencesOfSeq",
      "split", "splitNoEmpties", "splitAt", "foreach", "join", "slice",
      "exSlice", "exclusiveSlice", "inclusiveSlice", "sliceInPlace", "removeAt",
      "removeSeq", "removeSlice", "removePrefix", "removeSuffix", "removeLast",
      "removeEvenIndexes", "removeOddIndexes", "atInsertSeq", "insertAt",
      "preallocateToSize", "setSize", "set", "rangeFill", "reverse",
      "reverseInPlace", "sort", "translate", "repeat", "repeated", "interpolate",
      "interpolateInPlace", "format", "linePrint", "print", "println", "escape",
      "unescape", "hash", "isMutable", "isSymbol", "isEmpty", "isZero",
      "isEqualAnyCase", "isUppercase", "isLowercase", "isPathAbsolute",
      "percentEncoded", "percentDecoded", "urlEncoded", "urlDecoded",
      "pathComponent", "pathExtension", "lastPathComponent", "fileName",
      "appendPathSeq", "cloneAppendPath", "asIoPath", "asOSPath", "pack",
      "unpack", "bitAt", "bitCount", "byteAt", "bitwiseAnd", "bitwiseOr",
      "bitwiseXor", "bitwiseNot", "logicalAnd", "logicalOr", "min", "max",
      "sum", "mean", "meanSquare", "product", "normalize", "abs", "negate",
      "sqrt", "square", "exp", "log", "log10", "sin", "cos", "tan", "asin",
      "acos", "atan", "sinh", "cosh", "tanh", "ceil", "floor", "distanceTo",
      "dotProduct", "fromBase", "toBase", "with", "withStruct", "asStruct",
      "whiteSpaceStrings",
    ],
    MutableSequence: [
      "append", "appendSeq", "atPut", "atInsertSeq", "clear", "empty", "removeAt",
      "removeSeq", "removeSlice", "setSize", "copy", "reverseInPlace",
      "lowercase", "uppercase", "strip", "lstrip", "rstrip", "replaceSeq",
      "translate", "sort", "set", "setEncoding", "setItemType",
    ],
    Number: [
      "+", "-", "*", "/", "%", "**", "&", "|", "^", "<<", ">>",
      "abs", "sqrt", "squared", "cubed", "pow", "exp", "log", "log10", "log2",
      "sin", "cos", "tan", "asin", "acos", "atan", "atan2", "round", "roundDown",
      "ceil", "floor", "min", "max", "minMax", "mod", "clip", "between", "negate",
      "factorial", "combinations", "permutations", "isNan", "isEven", "isOdd",
      "isDigit", "isLetter", "isSpace", "isUppercase", "isLowercase",
      "isAlphaNumeric", "isHexDigit", "isPunctuation", "isPrint", "isGraph",
      "isControlCharacter", "isInASequenceSet", "toggle", "repeat", "toBase",
      "toBaseWholeBytes", "asString", "asHex", "asBinary", "asOctal",
      "asCharacter", "asBuffer", "asUint32Buffer", "asNumber", "asUppercase",
      "asLowercase", "at", "bitwiseAnd", "bitwiseOr", "bitwiseXor",
      "bitwiseComplement", "print", "integerMax", "integerMin", "longMax",
      "longMin", "shortMax", "shortMin", "floatMax", "floatMin", "doubleMin",
      "unsignedIntMax", "unsignedLongMax", "unsignedShortMax", "pi", "e", "inf",
      "nan", "constants",
    ],
    Block: [
      "call", "callWithArgList", "performOn", "message", "setMessage", "code",
      "setCode", "argumentNames", "setArgumentNames", "scope", "setScope",
      "passStops", "setPassStops", "asString", "asSimpleString", "print",
      "println", "justSerialized", "profilerTime", "setProfilerOn", "Formatter",
    ],
    Call: [
      "sender", "message", "activated", "slotContext", "target", "evalArgAt",
    ],
    CFunction: ["call", "setArgumentNames", "argumentNames", "asString", "print"],
    File: [
      "with", "setPath", "path", "name", "baseName", "exists", "open",
      "openForReading", "openForUpdating", "openForAppending", "close", "flush",
      "contents", "setContents", "appendToContents", "create", "remove",
      "readLine", "readLines", "readStringOfLength", "readBufferOfLength",
      "readToEnd", "readToBufferLength", "write", "foreach", "foreachLine",
      "rewind", "position", "setPosition", "positionAtEnd", "isAtEnd", "size",
      "statSize", "stat", "isDirectory", "isRegularFile", "isLink", "isSocket",
      "isPipe", "isOpen", "isUserExecutable", "mode", "descriptor", "pid",
      "protectionMode", "userId", "groupId", "moveTo", "copyToPath",
      "parentDirectory", "containingDirectory", "lastAccessDate",
      "lastDataChangeDate", "lastInfoChangeDate", "standardInput",
      "standardOutput", "standardError", "temporaryFile", "popen", "exitStatus",
      "termSignal", "lock", "reopen", "truncateToSize", "makeUnbuffered",
      "makeLineBuffered", "makeFullyBuffered", "asBuffer", "at", "atPut",
      "thisSourceFile", "streamTo", "streamToWithoutYielding", "startStreaming",
      "setStreamDestination", "streamDestination", "streamReadSize",
    ],
    Directory: [
      "with", "setPath", "path", "name", "exists", "create", "createIfAbsent",
      "createSubdirectory", "remove", "moveTo", "items", "localItems", "files",
      "directories", "fileNames", "filesWithExtension", "fileNamed",
      "directoryNamed", "at", "size", "walk", "isAccessible", "parentDirectory",
      "ancestorDirectories", "accessibleAncestors", "currentWorkingDirectory",
      "setCurrentWorkingDirectory", "recursiveFilesOfTypes",
    ],
    Date: [
      "now", "today", "clone", "fromNumber", "fromString", "fromSerialization",
      "asNumber", "asString", "asSerialization", "asAtomDate", "format", "year",
      "month", "day", "hour", "minute", "second", "setYear", "setMonth",
      "setDay", "setHour", "setMinute", "setSecond", "zone", "gmtOffset",
      "gmtOffsetSeconds", "isDST", "isDaylightSavingsTime", "isPast", "isToday",
      "isValidTime", "clock", "asUTC", "convertToLocal", "convertToUTC",
      "convertToZone", "setGmtOffset", "secondsSince", "secondsSinceNow",
      "secondsToRun", "cpuSecondsToRun", "dateAfterSeconds", "copy", "print",
    ],
    Duration: [
      "fromNumber", "asNumber", "asString", "totalSeconds", "years", "days",
      "hours", "minutes", "seconds", "setYears", "setDays", "setHours",
      "setMinutes", "setSeconds", "print",
    ],
    System: [
      "args", "exit", "getEnvironmentVariable", "setEnvironmentVariable",
      "getOptions", "platform", "platformVersion", "version", "distribution",
      "iospecVersion", "iovmName", "installPrefix", "ioPath", "launchPath",
      "launchScript", "sleep", "system", "runCommand", "errorNumber",
      "thisProcessPid", "activeCpus", "symbols", "setLobby", "userInterruptHandler",
      "maxRecycledObjects", "setMaxRecycledObjects", "recycledObjectCount",
    ],
    Coroutine: [
      "currentCoroutine", "currentFrame", "callStack", "backTraceString",
      "ioStack", "exception", "handlerStack", "isCurrent", "isYielding",
      "parentCoroutine", "recentInChain", "result", "resume", "resumeLater",
      "resumeParentCoroutine", "pause", "run", "yield", "showStack",
      "showYielding", "yieldingCoros", "call", "label", "setLabel",
      "setParentCoroutine", "setResult", "setException", "setStackSize",
      "stackSize", "typeId", "inException", "freeStack", "runLocals",
      "runMessage", "runTarget", "setRunLocals", "setRunMessage", "setRunTarget",
    ],
    Scheduler: [
      "currentCoroutine", "yieldingCoros", "setYieldingCoros", "timers", "setTimers",
    ],
    Exception: [
      "raise", "catch", "pass", "showStack", "caughtMessage", "error",
      "nestedException", "originalCall", "signal",
    ],
    Error: ["raise", "catch", "pass", "showStack"],
    Message: [
      "name", "setName", "arguments", "setArguments", "argAt", "argCount",
      "appendArg", "appendCachedArg", "argsEvaluatedIn", "evaluatedArgs",
      "cachedResult", "setCachedResult", "hasCachedResult", "removeCachedResult",
      "next", "setNext", "previous", "setPrevious", "nextIgnoreEndOfLines",
      "last", "lastBeforeEndOfLine", "code", "codeOfLength", "asString",
      "asSimpleString", "asStackEntry", "description", "label", "setLabel",
      "lineNumber", "setLineNumber", "characterNumber", "setCharacterNumber",
      "isEndOfLine", "clone", "doInContext", "union", "fromString", "message",
    ],
    Path: [
      "with", "absolute", "isPathAbsolute", "hasDriveLetters",
      "thisSourceFilePath",
    ],
  };

  const docFor = (proto: string, name: string): DocEntry | undefined => {
    const keyed = MEMBER_DOCS[proto + "." + name];
    if (keyed) return keyed;
    return MEMBER_DOCS[name];
  };

  // ──────────────────────────────────────────────────────────────────
  //  Snippets
  // ──────────────────────────────────────────────────────────────────

  const SNIPPETS: { label: string; detail: string; insert: string }[] = [
    { label: "proto", detail: "Prototype definition", insert: "${1:Name} := Object clone do(\n\t${0}\n)" },
    { label: "proto-method", detail: "Prototype with init", insert: "${1:Name} := Object clone do(\n\tinit := method(\n\t\t${0}\n\t)\n)" },
    { label: "clone", detail: "Clone a prototype", insert: "${1:name} := ${2:Object} clone" },
    { label: "method", detail: "Method definition", insert: "${1:name} := method(${2:args},\n\t${0}\n)" },
    { label: "block", detail: "Block definition", insert: "${1:name} := block(${2:args},\n\t${0}\n)" },
    { label: "slot", detail: "Slot assignment", insert: "${1:name} := ${0:value}" },
    { label: "newSlot", detail: "Slot with getter and setter", insert: 'newSlot("${1:name}", ${0:value})' },
    { label: "if", detail: "if message", insert: "if(${1:condition}, ${2:trueMessage}, ${0:falseMessage})" },
    { label: "ifTrue", detail: "ifTrue message", insert: "${1:condition} ifTrue(${0})" },
    { label: "ifFalse", detail: "ifFalse message", insert: "${1:condition} ifFalse(${0})" },
    { label: "while", detail: "while loop", insert: "while(${1:condition},\n\t${0}\n)" },
    { label: "for", detail: "for loop", insert: "for(${1:i}, ${2:0}, ${3:10},\n\t${0}\n)" },
    { label: "for-step", detail: "for loop with step", insert: "for(${1:i}, ${2:0}, ${3:10}, ${4:2},\n\t${0}\n)" },
    { label: "loop", detail: "loop until break", insert: "loop(\n\t${0}\n)" },
    { label: "repeat", detail: "Repeat n times", insert: "${1:3} repeat(\n\t${0}\n)" },
    { label: "foreach", detail: "foreach over a collection", insert: "${1:collection} foreach(${2:value},\n\t${0}\n)" },
    { label: "foreach-index", detail: "foreach with index", insert: "${1:collection} foreach(${2:i}, ${3:value},\n\t${0}\n)" },
    { label: "map", detail: "Map over a collection", insert: "${1:collection} map(${2:value}, ${0})" },
    { label: "select", detail: "Filter a collection", insert: "${1:collection} select(${2:value}, ${0})" },
    { label: "reduce", detail: "Reduce a collection", insert: "${1:collection} reduce(+)" },
    { label: "list", detail: "List literal", insert: "list(${0})" },
    { label: "list-clone", detail: "Empty list", insert: "${1:list} := List clone" },
    { label: "map-literal", detail: "Map literal", insert: "Map with(${0})" },
    { label: "string-interp", detail: "String interpolation", insert: '"${1:text} #{${2:expression}}" interpolate' },
    { label: "try", detail: "try / catch", insert: "e := try(\n\t${1:code}\n)\ne catch(Exception,\n\t${0}\n)" },
    { label: "raise", detail: "Raise an exception", insert: 'Exception raise("${0:message}")' },
    { label: "super", detail: "Send message to the proto", insert: "super(${0})" },
    { label: "resend", detail: "Resend to the proto", insert: "resend" },
    { label: "file-read", detail: "Read a whole file", insert: 'File with("${1:path}") contents' },
    { label: "file-write", detail: "Write a file", insert: 'File with("${1:path}") openForUpdating write("${2:text}") close' },
    { label: "async", detail: "Asynchronous send", insert: "${1:object} asyncSend(${2:message})" },
    { label: "future", detail: "Future send", insert: "${1:object} futureSend(${2:message})" },
    { label: "writeln", detail: "Print a line", insert: 'writeln("${1}")' },
  ];

  // ──────────────────────────────────────────────────────────────────
  //  1. Register language
  // ──────────────────────────────────────────────────────────────────

  monaco.languages.register({
    id: LANG,
    extensions: [".io"],
    aliases: ["Io", "io"],
    mimetypes: ["text/x-io"],
  });

  // ──────────────────────────────────────────────────────────────────
  //  2. Monarch tokenizer
  // ──────────────────────────────────────────────────────────────────

  monaco.languages.setMonarchTokensProvider(LANG, {
    defaultToken: "",
    tokenPostfix: ".io",

    keywords: KEYWORDS,
    controlKeywords: CONTROL,
    typeKeywords: PROTOS,
    constants: CONSTANTS,

    operators: [
      "::=", ":=", "=", "==", "!=", "<", ">", "<=", ">=",
      "+", "-", "*", "/", "%", "**", "&&", "||", "!",
      "&", "|", "^", "~", "<<", ">>", "..", "?", "@", "@@",
    ],

    symbols: /[=:!~?@$%^&*+\-\/|\\<>.]+/,
    escapes:
      /\\(?:[abfnrtv\\"']|x[0-9A-Fa-f]{1,4}|u[0-9A-Fa-f]{4}|[0-9]{1,3})/,

    tokenizer: {
      root: [
        // Shebang and line comments (`#` is a line comment in Io).
        [/#!.*$/, "comment.shebang"],
        [/\/\/.*$/, "comment"],
        [/#.*$/, "comment"],
        [/\/\*/, "comment", "@comment"],

        // Triple-quoted and regular strings.
        [/"""/, "string", "@string_triple"],
        [/"/, "string", "@string"],

        // Numbers: hex first, then decimal/exponent forms.
        [/0[xX][0-9a-fA-F]+/, "number.hex"],
        [
          /(?:\d[\d_]*\.[\d_]*|\.[\d_]+|\d[\d_]*)(?:[eE][\-+]?\d+)?/,
          "number",
        ],

        // Conditional send: `obj ?message`.
        [/\?[A-Za-z_]\w*/, "operator"],

        // Message names that take arguments.
        [
          /[A-Za-z_]\w*(?=\s*\()/,
          {
            cases: {
              "@controlKeywords": "keyword.control",
              "@keywords": "keyword",
              "@typeKeywords": "type",
              "@constants": "constant",
              "@default": "identifier.function",
            },
          },
        ],

        // Identifiers, keywords and prototype names.
        [
          /[A-Za-z_]\w*/,
          {
            cases: {
              "@controlKeywords": "keyword.control",
              "@keywords": "keyword",
              "@typeKeywords": "type",
              "@constants": "constant",
              "@default": "identifier",
            },
          },
        ],

        { include: "@whitespace" },

        // Delimiters and operators.
        [/[{}()\[\]]/, "@brackets"],
        [/[,;]/, "delimiter"],
        [
          /@symbols/,
          {
            cases: {
              "@operators": "operator",
              "@default": "",
            },
          },
        ],
      ],

      whitespace: [[/[ \t\r\n]+/, "white"]],

      // Nested block comments (`/* /* */ */`) are supported by the lexer.
      comment: [
        [/[^/*]+/, "comment"],
        [/\*\//, "comment", "@pop"],
        [/\/\*/, "comment", "@push"],
        [/[/*]/, "comment"],
      ],

      string: [
        [/#\{/, "string.interpolation", "@interpolation"],
        [/[^\\"#]+/, "string"],
        [/@escapes/, "string.escape"],
        [/\\./, "string.escape.invalid"],
        [/"/, "string", "@pop"],
        [/#/, "string"],
      ],

      string_triple: [
        [/"""/, "string", "@pop"],
        [/[^"]+/, "string"],
        [/"/, "string"],
      ],

      interpolation: [
        [/\{/, "delimiter.bracket", "@push"],
        [/\}/, "delimiter.bracket", "@pop"],
        [/[^{}]+/, "identifier"],
      ],
    },
  } as any);

  // ──────────────────────────────────────────────────────────────────
  //  3. Language configuration
  // ──────────────────────────────────────────────────────────────────

  monaco.languages.setLanguageConfiguration(LANG, {
    comments: { lineComment: "//", blockComment: ["/*", "*/"] },
    brackets: [
      ["{", "}"],
      ["[", "]"],
      ["(", ")"],
    ],
    autoClosingPairs: [
      { open: "{", close: "}" },
      { open: "[", close: "]" },
      { open: "(", close: ")" },
      { open: '"', close: '"', notIn: ["string", "comment"] },
    ],
    surroundingPairs: [
      { open: "{", close: "}" },
      { open: "[", close: "]" },
      { open: "(", close: ")" },
      { open: '"', close: '"' },
    ],
    indentationRules: {
      increaseIndentPattern: /[{[(]\s*$/,
      decreaseIndentPattern: /^\s*[}\])]/,
    },
    folding: {
      markers: {
        start: /^\s*\/\/\s*#?region\b/,
        end: /^\s*\/\/\s*#?endregion\b/,
      },
    },
    wordPattern:
      /(-?\d*\.\d\w*)|([^`~!@#%^&*()\-=+[{\]}\\|;:'",.<>/?\s]+)/g,
  });

  // ──────────────────────────────────────────────────────────────────
  //  Shared parsing helpers
  // ──────────────────────────────────────────────────────────────────

  const blankStrings = (line: string) =>
    line.replace(/"(?:[^"\\]|\\.)*"/g, (m) => " ".repeat(m.length));

  const codeOf = (line: string) =>
    blankStrings(line)
      .replace(/\/\/.*$/, "")
      .replace(/#.*$/, "");

  type Sym = {
    name: string;
    kind: string;
    line: number;
    col: number;
    detail: string;
    params?: string;
    doc?: string;
  };

  const extractDocComment = (lines: string[], lineIndex: number) => {
    const docs: string[] = [];
    for (let i = lineIndex - 1; i >= 0; i--) {
      const t = lines[i].trim();
      if (t.startsWith("//") || t.startsWith("#")) {
        docs.unshift(t.replace(/^(?:\/\/|#)\/?/, "").trim());
      } else if (t === "") {
        continue;
      } else {
        break;
      }
    }
    return docs.filter(Boolean).join("\n");
  };

  // Split a comma-separated argument list at the top nesting level.
  const splitTopLevel = (text: string): string[] => {
    const out: string[] = [];
    let depth = 0;
    let cur = "";
    for (const ch of text) {
      if (ch === "(" || ch === "[" || ch === "{") depth++;
      else if (ch === ")" || ch === "]" || ch === "}") depth--;
      if (ch === "," && depth === 0) {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  };

  // Argument names of a `method(...)`/`block(...)` call: the top-level
  // segments that are a single identifier (the body is the final segment).
  const argumentNames = (inner: string) =>
    splitTopLevel(inner)
      .slice(0, -1)
      .map((s) => s.trim())
      .filter((s) => /^[A-Za-z_]\w*$/.test(s));

  const DECL_RE = /^\s*(?:[A-Za-z_]\w*\s+)?([A-Za-z_]\w*)\s*(?:::=|:=|=(?!=))/;
  const NEW_SLOT_RE = /^\s*(?:[A-Za-z_]\w*\s+)?([A-Za-z_]\w*)\s*::=/;
  const METHOD_RE = /^\s*(?:[A-Za-z_]\w*\s+)?([A-Za-z_]\w*)\s*:=\s*method\s*\((.*)$/;
  const BLOCK_RE = /^\s*(?:[A-Za-z_]\w*\s+)?([A-Za-z_]\w*)\s*:=\s*block\s*\((.*)$/;
  const CLONE_RE = /^\s*(?:[A-Za-z_]\w*\s+)?([A-Za-z_]\w*)\s*:=\s*([A-Za-z_]\w*)\s+clone\b/;

  const parseSymbols = (model: Monaco.editor.ITextModel): Sym[] => {
    const lines = model.getLinesContent();
    const symbols: Sym[] = [];
    const seen = new Set<string>();

    for (let i = 0; i < lines.length; i++) {
      const code = codeOf(lines[i]);
      let m: RegExpMatchArray | null;

      if ((m = code.match(METHOD_RE))) {
        const params = argumentNames(m[2]).join(", ");
        seen.add(m[1]);
        symbols.push({
          name: m[1],
          kind: "method",
          line: i + 1,
          col: (lines[i].indexOf(m[1]) + 1) || 1,
          detail: `${m[1]} := method(${params})`,
          params,
          doc: extractDocComment(lines, i),
        });
        continue;
      }
      if ((m = code.match(BLOCK_RE))) {
        const params = argumentNames(m[2]).join(", ");
        seen.add(m[1]);
        symbols.push({
          name: m[1],
          kind: "block",
          line: i + 1,
          col: (lines[i].indexOf(m[1]) + 1) || 1,
          detail: `${m[1]} := block(${params})`,
          params,
          doc: extractDocComment(lines, i),
        });
        continue;
      }
      if ((m = code.match(CLONE_RE))) {
        seen.add(m[1]);
        symbols.push({
          name: m[1],
          kind: "proto",
          line: i + 1,
          col: (lines[i].indexOf(m[1]) + 1) || 1,
          detail: `${m[1]} := ${m[2]} clone`,
          doc: extractDocComment(lines, i),
        });
        continue;
      }
      if ((m = code.match(NEW_SLOT_RE))) {
        if (m[1] === "newSlot") continue;
        seen.add(m[1]);
        symbols.push({
          name: m[1],
          kind: "slot",
          line: i + 1,
          col: (lines[i].indexOf(m[1]) + 1) || 1,
          detail: code.trim(),
          doc: extractDocComment(lines, i),
        });
        continue;
      }
      if ((m = code.match(DECL_RE))) {
        if (["newSlot", "setSlot", "updateSlot"].includes(m[1])) continue;
        if (seen.has(m[1])) continue;
        seen.add(m[1]);
        symbols.push({
          name: m[1],
          kind: "slot",
          line: i + 1,
          col: (lines[i].indexOf(m[1]) + 1) || 1,
          detail: code.trim(),
          doc: extractDocComment(lines, i),
        });
      }
    }
    return symbols;
  };

  // Infer the type of the object a message is being sent to by looking at the
  // text that precedes the message name. This powers receiver-aware
  // completion and hover without needing semantic analysis.
  const localTypes = (model: Monaco.editor.ITextModel) => {
    const map = new Map<string, string>();
    const text = model.getValue();
    const assign =
      /\b([A-Za-z_]\w*)\s*:=\s*(?:([A-Za-z_]\w*)\s*(?:clone|with|now|today|currentWorkingDirectory|new)\b|list\s*\(|method\s*\(|block\s*\(|("(?:[^"\\]|\\.)*")|(-?(?:0[xX][0-9a-fA-F]+|\d*\.\d+|\d+)))/g;
    let m: RegExpExecArray | null;
    while ((m = assign.exec(text)) !== null) {
      const name = m[1];
      if (m[2]) {
        map.set(name, m[2]);
      } else if (m[3]) {
        map.set(name, "Sequence");
      } else if (m[4]) {
        map.set(name, "Number");
      } else if (/list\s*\(/.test(m[0])) {
        map.set(name, "List");
      } else if (/method\s*\(|block\s*\(/.test(m[0])) {
        map.set(name, "Block");
      }
    }
    return map;
  };

  const inferReceiver = (
    before: string,
    types: Map<string, string>,
  ): string | null => {
    const trimmed = before.replace(/\s+$/, "");
    if (!trimmed) return null;

    if (/"""[\s\S]*"""$|"(?:[^"\\]|\\.)*"$/.test(trimmed)) {
      return "Sequence";
    }
    if (/(?:0[xX][0-9a-fA-F]+|(?:\d*\.\d+|\d+)(?:[eE][\-+]?\d+)?)$/.test(trimmed)) {
      return "Number";
    }
    const id = trimmed.match(/([A-Za-z_]\w*)$/);
    if (id) {
      const name = id[1];
      if (types.has(name)) return types.get(name) as string;
      if (PROTO_DOCS[name] && !CONSTANTS.includes(name)) return name;
      if (name === "self" || name === "thisContext" || name === "Lobby") {
        return "Object";
      }
      return null;
    }
    if (/list\s*\($/.test(trimmed)) return "List";
    if (/Map\s+with\s*\($/.test(trimmed)) return "Map";
    return null;
  };

  // Membership in a proto's member list, following the Object parent.
  const membersOf = (proto: string): Set<string> => {
    const set = new Set<string>(PROTO_METHODS[proto] ?? []);
    if (proto !== "Object") {
      for (const m of PROTO_METHODS.Object) set.add(m);
    }
    return set;
  };

  // ──────────────────────────────────────────────────────────────────
  //  4. Scope-aware binding resolution (definition + rename)
  // ──────────────────────────────────────────────────────────────────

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

    // Io groups with any of ( [ { and closes with any of ) ] }. Nested
    // groups act as scopes (method/block bodies and argument lists).
    type Scope = { start: number; end: number; names: Set<string> };
    const scopes: Scope[] = [];
    const open: Scope[] = [];
    for (let i = 0; i < lines.length; i++) {
      const code = codeOf(lines[i]);
      for (let c = 0; c < code.length; c++) {
        const ch = code[c];
        if (ch === "(" || ch === "[" || ch === "{") {
          const scope: Scope = { start: at(i, c), end: Infinity, names: new Set() };
          scopes.push(scope);
          open.push(scope);
        } else if (ch === ")" || ch === "]" || ch === "}") {
          const scope = open.pop();
          if (scope) scope.end = at(i, c);
        }
      }
    }
    const eof = at(lines.length - 1, (lines[lines.length - 1] ?? "").length);
    for (const scope of open) scope.end = eof;

    // File-level scope: Io has no globals, so top-level slots are declared in
    // the script's own scope. Giving the whole document a scope lets those
    // names resolve (and rename) like any other binding.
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

    const declarations: { start: number; end: number; scope?: Scope }[] = [];

    // Assignment declarations: `name := ...`, `name ::= ...`, `name = ...`.
    const declaration = new RegExp(
      "\\b" + esc(name) + "\\s*(?:::=|:=|=(?!=))",
      "g",
    );
    for (let i = 0; i < lines.length; i++) {
      const code = codeOf(lines[i]);
      declaration.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = declaration.exec(code)) !== null) {
        const owner = enclosing(at(i, m.index));
        if (owner) owner.names.add(name);
        declarations.push({
          start: at(i, m.index),
          end: at(i, m.index) + name.length,
          scope: owner,
        });
      }
    }

    // Parameters: identifiers in the argument list of a method/block call.
    const params = /\b(method|block)\s*\(/g;
    for (let i = 0; i < lines.length; i++) {
      const code = codeOf(lines[i]);
      params.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = params.exec(code)) !== null) {
        const openIndex = m.index + m[0].length - 1;
        let depth = 0;
        let endIndex = -1;
        for (let c = openIndex; c < code.length; c++) {
          if ("([{".includes(code[c])) depth++;
          else if (")]}".includes(code[c])) {
            depth--;
            if (depth === 0) {
              endIndex = c;
              break;
            }
          }
        }
        const inner = code.slice(openIndex + 1, endIndex < 0 ? code.length : endIndex);
        for (const arg of argumentNames(inner)) {
          if (arg !== name) continue;
          const argIndex = inner.indexOf(arg);
          const offset = at(i, openIndex + 1 + argIndex);
          const owner = enclosing(offset);
          if (owner) owner.names.add(name);
          declarations.push({ start: offset, end: offset + arg.length, scope: owner });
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
        if (before.endsWith("?") || before.endsWith("@")) continue;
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
    triggerCharacters: ["(", '"', "=", ":"],
    provideCompletionItems(model, position) {
      const CIK = monaco.languages.CompletionItemKind;
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };
      const lineBefore = model.getValueInRange({
        startLineNumber: position.lineNumber,
        startColumn: 1,
        endLineNumber: position.lineNumber,
        endColumn: word.startColumn,
      });

      const types = localTypes(model);
      const receiver = inferReceiver(lineBefore, types);
      const suggestions: any[] = [];

      const addMember = (proto: string, member: string, sortPrefix: string) => {
        const doc = docFor(proto, member);
        const takesArgs = !!doc?.sig && !/\(\s*\)/.test(doc.sig);
        suggestions.push({
          label: member,
          kind: CIK.Method,
          insertText: takesArgs ? member + "($0)" : member,
          insertTextRules: takesArgs
            ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet
            : undefined,
          detail: doc?.sig ? doc.sig : `${proto} member`,
          documentation: doc ? { value: doc.doc } : undefined,
          range,
          sortText: sortPrefix + member,
        });
      };

      // Receiver-aware member completion.
      if (receiver) {
        const members = membersOf(receiver);
        for (const member of members) addMember(receiver, member, "0_");
      }

      // Object-level control flow and introspection (always useful).
      for (const member of PROTO_METHODS.Object) {
        if (receiver && membersOf(receiver).has(member)) continue;
        addMember("Object", member, "2_");
      }

      // Prototypes and singletons as message targets.
      for (const name of Object.keys(PROTO_DOCS)) {
        suggestions.push({
          label: name,
          kind: CONSTANTS.includes(name) ? CIK.Constant : CIK.Class,
          insertText: name,
          detail: `proto ${name}`,
          documentation: { value: PROTO_DOCS[name] },
          range,
          sortText: "4_" + name,
        });
      }

      // Snippets.
      for (const s of SNIPPETS) {
        suggestions.push({
          label: s.label,
          kind: CIK.Snippet,
          insertText: s.insert,
          insertTextRules:
            monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          detail: s.detail + " (snippet)",
          range,
          sortText: "1_" + s.label,
        });
      }

      // Locals and file symbols.
      const seen = new Set<string>();
      for (const [name, type] of types) {
        if (seen.has(name)) continue;
        seen.add(name);
        suggestions.push({
          label: name,
          kind: CIK.Variable,
          insertText: name,
          detail: `local ${name}: ${type}`,
          range,
          sortText: "0_" + name,
        });
      }
      for (const sym of parseSymbols(model)) {
        if (seen.has(sym.name)) continue;
        seen.add(sym.name);
        suggestions.push({
          label: sym.name,
          kind:
            sym.kind === "method"
              ? CIK.Method
              : sym.kind === "block"
                ? CIK.Function
                : sym.kind === "proto"
                  ? CIK.Class
                  : CIK.Variable,
          insertText:
            sym.kind === "method" && sym.params ? sym.name + "($0)" : sym.name,
          insertTextRules:
            sym.kind === "method" && sym.params
              ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet
              : undefined,
          detail: sym.detail,
          documentation: sym.doc ? { value: sym.doc } : undefined,
          range,
          sortText: "0_" + sym.name,
        });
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

      // Prototypes and singletons.
      if (PROTO_DOCS[token]) {
        return {
          range: hoverRange,
          contents: [
            { value: "```io\n" + token + "\n```" },
            { value: PROTO_DOCS[token] },
          ],
        };
      }

      // Receiver-aware method documentation.
      const code = codeOf(model.getLineContent(position.lineNumber));
      const before = code.slice(0, word.startColumn - 1);
      const receiver = inferReceiver(before, localTypes(model));
      const searchOrder = receiver ? [receiver, "Object"] : [];
      for (const proto of searchOrder) {
        const doc = MEMBER_DOCS[proto + "." + token] ?? MEMBER_DOCS[token];
        if (doc) {
          return {
            range: hoverRange,
            contents: [
              { value: "```io\n" + (doc.sig ?? token) + "\n```" },
              { value: doc.doc },
              { value: "_" + proto + " member_" },
            ],
          };
        }
      }

      // Any prototype that defines this member.
      for (const proto of Object.keys(PROTO_METHODS)) {
        if (!(PROTO_METHODS[proto] ?? []).includes(token)) continue;
        if (proto === "Object") continue;
        const doc = docFor(proto, token);
        return {
          range: hoverRange,
          contents: [
            { value: "```io\n" + (doc?.sig ?? token) + "\n```" },
            { value: doc ? doc.doc : `${proto} member.` },
            { value: "_" + proto + " member_" },
          ],
        };
      }

      // Keywords / constants.
      if ([...KEYWORDS, ...CONSTANTS].includes(token)) {
        return {
          range: hoverRange,
          contents: [{ value: "```io\n" + token + "\n```" }, { value: "_keyword_" }],
        };
      }

      // File symbols.
      const sym = parseSymbols(model).find((s) => s.name === token);
      if (sym) {
        const contents = [{ value: "```io\n" + sym.detail + "\n```" }];
        if (sym.doc) contents.push({ value: sym.doc });
        contents.push({ value: `_Defined at line ${sym.line}_` });
        return { range: hoverRange, contents };
      }

      return null;
    },
  });

  // ──────────────────────────────────────────────────────────────────
  //  7. Definition provider
  // ──────────────────────────────────────────────────────────────────

  monaco.languages.registerDefinitionProvider(LANG, {
    provideDefinition(model, position) {
      const binding = resolveBinding(model, position);
      if (binding && binding.declaration) {
        const d = binding.declaration;
        return {
          uri: model.uri,
          range: new monaco.Range(d.line, d.startColumn, d.line, d.endColumn),
        };
      }
      const word = model.getWordAtPosition(position);
      if (!word) return null;
      const sym = parseSymbols(model).find((s) => s.name === word.word);
      if (sym) {
        return {
          uri: model.uri,
          range: new monaco.Range(
            sym.line,
            sym.col,
            sym.line,
            sym.col + sym.name.length,
          ),
        };
      }
      return null;
    },
  });

  // ──────────────────────────────────────────────────────────────────
  //  8. Rename provider (scope-aware)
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
      if (PROTO_DOCS[word.word] || KEYWORDS.includes(word.word)) {
        return { rejectReason: "Cannot rename a built-in proto or keyword." };
      }
      const binding = resolveBinding(model, position);
      if (!binding || !binding.declared) {
        return { rejectReason: "Cannot rename this element; it is not declared in this file." };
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
  //  9. Document symbol provider (outline)
  // ──────────────────────────────────────────────────────────────────

  const blockEnd = (model: Monaco.editor.ITextModel, lineNumber: number) => {
    const lines = model.getLinesContent();
    let depth = 0;
    let opened = false;
    for (let i = lineNumber - 1; i < lines.length; i++) {
      const code = codeOf(lines[i]);
      for (const ch of code) {
        if ("([{".includes(ch)) {
          depth++;
          opened = true;
        } else if (")]}".includes(ch)) {
          depth--;
          if (opened && depth === 0) return i + 1;
        }
      }
      if (i === lineNumber - 1 && !opened) return lineNumber;
    }
    return lineNumber;
  };

  monaco.languages.registerDocumentSymbolProvider(LANG, {
    provideDocumentSymbols(model) {
      const SK = monaco.languages.SymbolKind;
      const symbols = parseSymbols(model).map((sym) => {
        let kind = SK.Variable;
        if (sym.kind === "method") kind = SK.Method;
        else if (sym.kind === "block") kind = SK.Function;
        else if (sym.kind === "proto") kind = SK.Class;
        else if (sym.kind === "slot") kind = SK.Property;

        const end = Math.max(sym.line, blockEnd(model, sym.line));
        const selectionRange = new monaco.Range(
          sym.line,
          sym.col,
          sym.line,
          sym.col + sym.name.length,
        );
        return {
          name: sym.name,
          detail: sym.kind,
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
      return symbols;
    },
  });

  // ──────────────────────────────────────────────────────────────────
  //  10. Signature help provider
  // ──────────────────────────────────────────────────────────────────

  monaco.languages.registerSignatureHelpProvider(LANG, {
    signatureHelpTriggerCharacters: ["(", ","],
    provideSignatureHelp(model, position) {
      const textUntil = model.getValueInRange({
        startLineNumber: 1,
        startColumn: 1,
        endLineNumber: position.lineNumber,
        endColumn: position.column,
      });

      let depth = 0;
      let openIndex = -1;
      let activeParam = 0;
      for (let i = textUntil.length - 1; i >= 0; i--) {
        const c = textUntil[i];
        if (c === ")" || c === "]" || c === "}") depth++;
        else if (c === "(" || c === "[" || c === "{") {
          if (depth === 0) {
            openIndex = i;
            break;
          }
          depth--;
        } else if (c === "," && depth === 0) activeParam++;
      }
      if (openIndex < 0) return null;

      const nameMatch = textUntil
        .substring(0, openIndex)
        .match(/([A-Za-z_]\w*)\s*$/);
      if (!nameMatch) return null;
      const messageName = nameMatch[1];

      const build = (label: string, params: string[], documentation: string) => ({
        value: {
          signatures: [
            {
              label,
              documentation,
              parameters: params.map((p) => ({ label: p })),
            },
          ],
          activeSignature: 0,
          activeParameter: Math.min(activeParam, Math.max(0, params.length - 1)),
        },
        dispose() {},
      });

      // File-defined methods take precedence.
      const sym = parseSymbols(model).find(
        (s) => s.name === messageName && s.kind === "method",
      );
      if (sym) {
        const params = sym.params ? splitTopLevel(sym.params) : [];
        const label = `${messageName}(${params.join(", ")})`;
        return build(label, params, sym.doc || `Defined at line ${sym.line}`);
      }

      const doc = MEMBER_DOCS[messageName];
      if (doc?.sig) {
        const inner = doc.sig.match(/\(([^)]*)\)/)?.[1] ?? "";
        const params = inner
          ? splitTopLevel(inner).filter((p) => p !== "...")
          : [];
        return build(doc.sig, params, doc.doc);
      }

      return null;
    },
  });

  // ──────────────────────────────────────────────────────────────────
  //  11. Folding range provider
  // ──────────────────────────────────────────────────────────────────

  monaco.languages.registerFoldingRangeProvider(LANG, {
    provideFoldingRanges(model) {
      const lines = model.getLinesContent();
      const ranges: any[] = [];
      const stack: number[] = [];
      let blockComment: number | null = null;

      for (let i = 0; i < lines.length; i++) {
        const code = codeOf(lines[i]);
        for (const ch of code) {
          if ("([{".includes(ch)) stack.push(i);
          else if (")]}".includes(ch)) {
            if (stack.length) {
              const start = stack.pop() as number;
              if (i > start) {
                ranges.push({
                  start: start + 1,
                  end: i + 1,
                  kind: monaco.languages.FoldingRangeKind.Region,
                });
              }
            }
          }
        }

        if (blockComment === null && lines[i].includes("/*") && !lines[i].includes("*/")) {
          blockComment = i;
        } else if (blockComment !== null && lines[i].includes("*/")) {
          if (i > blockComment) {
            ranges.push({
              start: blockComment + 1,
              end: i + 1,
              kind: monaco.languages.FoldingRangeKind.Comment,
            });
          }
          blockComment = null;
        }

        const trimmed = lines[i].trimStart();
        if (trimmed.startsWith("//") || trimmed.startsWith("#")) {
          let end = i + 1;
          while (end < lines.length) {
            const t = lines[end].trimStart();
            if (!(t.startsWith("//") || t.startsWith("#"))) break;
            end++;
          }
          if (end > i + 1) {
            ranges.push({
              start: i + 1,
              end,
              kind: monaco.languages.FoldingRangeKind.Comment,
            });
          }
          i = end - 1;
        }
      }

      return ranges;
    },
  });
};
