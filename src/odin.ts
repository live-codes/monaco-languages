// odin.ts
import type * as Monaco from "monaco-editor";

export default (monaco: typeof Monaco) => {
  const ODIN_LANG_ID = "odin";

  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  // ────────────────────────────────────────────────────────────────────
  //  Language knowledge
  // ────────────────────────────────────────────────────────────────────

  const ODIN_KEYWORDS = [
    "asm",
    "auto_cast",
    "bit_field",
    "bit_set",
    "break",
    "case",
    "cast",
    "context",
    "continue",
    "defer",
    "distinct",
    "do",
    "dynamic",
    "else",
    "enum",
    "fallthrough",
    "for",
    "foreign",
    "if",
    "import",
    "in",
    "map",
    "matrix",
    "not_in",
    "or_else",
    "or_return",
    "package",
    "proc",
    "return",
    "struct",
    "switch",
    "transmute",
    "typeid",
    "union",
    "using",
    "when",
    "where",
  ];

  const ODIN_TYPES = [
    "bool",
    "b8",
    "b16",
    "b32",
    "b64",
    "int",
    "uint",
    "uintptr",
    "i8",
    "i16",
    "i32",
    "i64",
    "i128",
    "u8",
    "u16",
    "u32",
    "u64",
    "u128",
    "i16le",
    "i32le",
    "i64le",
    "i128le",
    "u16le",
    "u32le",
    "u64le",
    "u128le",
    "i16be",
    "i32be",
    "i64be",
    "i128be",
    "u16be",
    "u32be",
    "u64be",
    "u128be",
    "f16",
    "f32",
    "f64",
    "f16le",
    "f32le",
    "f64le",
    "f16be",
    "f32be",
    "f64be",
    "complex32",
    "complex64",
    "complex128",
    "quaternion64",
    "quaternion128",
    "quaternion256",
    "rune",
    "byte",
    "string",
    "cstring",
    "string16",
    "cstring16",
    "rawptr",
    "any",
  ];

  const ODIN_CONSTANTS = [
    "true",
    "false",
    "nil",
    "ODIN_OS",
    "ODIN_ARCH",
    "ODIN_ENDIAN",
    "ODIN_BUILD_MODE",
    "ODIN_DEBUG",
    "ODIN_VERSION",
    "ODIN_ROOT",
    "ODIN_COMPILER",
    "ODIN_VENDOR",
    "ODIN_TEST",
    "ODIN_NO_CRT",
    "ODIN_NO_ENTRY_POINT",
    "ODIN_DEFAULT_TO_NIL_ALLOCATOR",
  ];

  const ODIN_BUILTINS = [
    "len",
    "cap",
    "size_of",
    "align_of",
    "offset_of",
    "offset_of_by_string",
    "type_of",
    "typeid_of",
    "type_info_of",
    "min",
    "max",
    "clamp",
    "abs",
    "sign",
    "swizzle",
    "complex",
    "quaternion",
    "real",
    "imag",
    "jmag",
    "kmag",
    "conj",
    "expand_values",
    "compress_values",
    "soa_zip",
    "soa_unzip",
    "raw_data",
    "unreachable",
    "card",
    "new",
    "make",
    "delete",
    "append",
    "pop",
    "pop_front",
    "unordered_remove",
    "ordered_remove",
    "remove_range",
    "clear",
    "resize",
    "reserve",
    "shrink",
    "inject_at",
    "assign_at",
    "non_zero_append",
    "non_zero_resize",
    "assert",
    "panic",
    "unimplemented",
  ];

  type DocEntry = { sig: string; doc: string };

  const KEYWORD_DOCS: Record<string, DocEntry> = {
    package: {
      sig: "package name",
      doc: "Declares the package name for the current file. Every Odin file must begin with a package declaration.",
    },
    import: {
      sig: 'import "core:fmt"',
      doc: "Imports a package. An optional alias may precede the path: `import f \"core:fmt\"`.",
    },
    proc: {
      sig: "name :: proc(params) -> ReturnType { }",
      doc: "Declares a procedure. `proc` literals can also be used as values (procedure types).",
    },
    struct: {
      sig: "Name :: struct {\n\tfield: Type,\n}",
      doc: "Declares a record type: a collection of named fields.",
    },
    enum: {
      sig: "Name :: enum {\n\tA, B, C,\n}",
      doc: "Declares an enumeration. An optional backing integer type may be given: `enum u8 { ... }`.",
    },
    union: {
      sig: "Name :: union {\n\tA, B,\n}",
      doc: "Declares a discriminated (tagged) union. The zero value of a union is `nil`.",
    },
    bit_set: {
      sig: "Name :: bit_set[Element]",
      doc: "Declares a set of bits. The element type is an enum or a range, e.g. `bit_set[0..<10]`.",
    },
    bit_field: {
      sig: "Name :: bit_field Backing {\n\tfield: Type | width,\n}",
      doc: "Declares a bit-packed record. The backing type must be an integer or an array of integers.",
    },
    map: {
      sig: "map[KeyType]ValueType",
      doc: "A built-in hash map. The zero value of a map is `nil`; create one with `make(map[K]V)` and free it with `delete`.",
    },
    matrix: {
      sig: "matrix[Rows, Columns]ElementType",
      doc: "A built-in mathematical matrix type, stored in column-major order by default.",
    },
    dynamic: {
      sig: "[dynamic]T",
      doc: "A dynamic array: a resizable, allocated array. Modify it with `append`, `pop`, `clear`, `resize`, `reserve`, and free it with `delete`.",
    },
    distinct: {
      sig: "Name :: distinct BaseType",
      doc: "Creates a new named type with the same underlying representation as `BaseType`, but which is not interchangeable with it.",
    },
    foreign: {
      sig: 'foreign import lib "libname" {\n\tproc: proc "c" ()\n}',
      doc: "Declares a foreign (C ABI) block, importing symbols from another library.",
    },
    using: {
      sig: "using name: Type",
      doc: "Promotes a field's members into the enclosing scope, or brings an enum's members into scope.",
    },
    when: {
      sig: "when CONDITION { }",
      doc: "Compile-time conditional branch. The condition must be a constant expression.",
    },
    where: {
      sig: "proc_name :: proc($T: typeid) where type_is_integer(T) { }",
      doc: "Adds constraints to a polymorphic declaration.",
    },
    if: {
      sig: "if cond { } else if { } else { }",
      doc: "Conditional branch. An initial statement may precede the condition: `if x := foo(); x < 0 { }`.",
    },
    else: { sig: "else", doc: "Alternative branch of an `if`, `when`, or a ternary expression." },
    for: {
      sig: "for i := 0; i < n; i += 1 { }",
      doc: "The single loop construct: C-style, condition-only (while), or range-based (`for x in xs`).",
    },
    switch: {
      sig: "switch x {\ncase 1:\ncase:\n}",
      doc: "Multi-way branch. Cases do not fall through by default; use `fallthrough` to fall through to the next case.",
    },
    case: { sig: "case value:", doc: "A branch label within a `switch` statement." },
    break: { sig: "break", doc: "Leaves the innermost loop or switch, or a labeled construct: `break label`." },
    continue: { sig: "continue", doc: "Begins the next iteration of the innermost loop." },
    fallthrough: { sig: "fallthrough", doc: "Falls through into the next `case` block of a switch." },
    return: { sig: "return value", doc: "Returns from the current procedure, optionally with values." },
    defer: { sig: "defer statement", doc: "Defers the execution of a statement until the end of the enclosing scope. Deferred statements run in reverse order." },
    do: {
      sig: "for cond do statement",
      doc: "Introduces a single statement in place of a block (both braces `{ }` and `do` are accepted after `if`, `for`, and `when`).",
    },
    in: { sig: "e in A", doc: "Membership test for `bit_set` and `map` types, and the range-based `for ... in` form." },
    not_in: { sig: "e not_in A", doc: "Negated membership test for `bit_set` and `map` types." },
    asm: { sig: "asm { }", doc: "An inline assembly block." },
    cast: { sig: "cast(T)x", doc: "Explicit type conversion. Unlike `transmute`, this converts the value rather than reinterpreting its bits." },
    transmute: { sig: "transmute(T)x", doc: "Reinterprets the bits of a value as another type of the same size." },
    auto_cast: { sig: "y := auto_cast x", doc: "Casts an expression to the destination type if possible. Intended for prototyping only." },
    context: { sig: "context", doc: "The implicit context value, holding the current allocator, logger, and other runtime state." },
    typeid: { sig: "typeid", doc: "A unique runtime identifier for an Odin type." },
    or_else: { sig: "x := v or_else fallback", doc: "Provides a fallback value when the right-hand side is an optional-ok expression that reports failure." },
    or_return: { sig: "v or_return", doc: "Returns early from the procedure when the optional-ok expression reports failure." },
  };

  const BUILTIN_DOCS: Record<string, DocEntry> = {
    len: { sig: "len(x) -> int", doc: "The length of a string, array, slice, dynamic array or map." },
    cap: { sig: "cap(x) -> int", doc: "The capacity of an array, slice, dynamic array or map." },
    size_of: { sig: "size_of(T) -> int", doc: "The size of a type in bytes." },
    align_of: { sig: "align_of(T) -> int", doc: "The alignment of a type in bytes." },
    offset_of: { sig: "offset_of(T, field) -> int", doc: "The byte offset of a field within a struct." },
    offset_of_by_string: { sig: 'offset_of_by_string(T, "field") -> int', doc: "The byte offset of a struct field, looked up by name." },
    type_of: { sig: "type_of(x) -> typeid", doc: "The type of an expression." },
    typeid_of: { sig: "typeid_of(T) -> typeid", doc: "The `typeid` of a type." },
    type_info_of: { sig: "type_info_of(T) -> ^runtime.Type_Info", doc: "The runtime type information for a type." },
    min: { sig: "min(a, b, ...) -> T", doc: "The minimum of the given values, or the smallest value of a type: `min(i8)`." },
    max: { sig: "max(a, b, ...) -> T", doc: "The maximum of the given values, or the largest value of a type: `max(u16)`." },
    clamp: { sig: "clamp(x, lo, hi) -> T", doc: "Clamps a value between two bounds." },
    abs: { sig: "abs(x) -> T", doc: "The absolute value of a number." },
    sign: { sig: "sign(x) -> int", doc: "Returns -1, 0, or 1 according to the sign of a number." },
    swizzle: { sig: "swizzle(a, indices...) -> [N]T", doc: "Rearranges the elements of an array-like value by index." },
    complex: { sig: "complex(real, imag) -> Complex", doc: "Constructs a complex value from real and imaginary parts." },
    quaternion: { sig: "quaternion(real, i, j, k) -> Quaternion", doc: "Constructs a quaternion value." },
    real: { sig: "real(x) -> F", doc: "The real part of a complex number or quaternion." },
    imag: { sig: "imag(x) -> F", doc: "The `i` component of a complex number or quaternion." },
    jmag: { sig: "jmag(x) -> F", doc: "The `j` component of a quaternion." },
    kmag: { sig: "kmag(x) -> F", doc: "The `k` component of a quaternion." },
    conj: { sig: "conj(x) -> T", doc: "The conjugate of a complex number, quaternion, or matrix." },
    expand_values: { sig: "expand_values(x) -> ...", doc: "Expands a struct or array value into multiple values, in field or element order. Shorthand: `**x`." },
    compress_values: { sig: "compress_values(...) -> T", doc: "Packs multiple values into a single struct or array value." },
    soa_zip: { sig: "soa_zip(...) -> #soa[]T", doc: "Treats several slices as a single structure-of-arrays slice." },
    soa_unzip: { sig: "soa_unzip(s) -> (...)", doc: "Recovers the individual slices from a structure-of-arrays slice." },
    raw_data: { sig: "raw_data(x) -> [^]T", doc: "Returns a multi-pointer to the underlying data of a slice or dynamic array." },
    unreachable: { sig: "unreachable()", doc: "Marks a point in the code that can never be reached." },
    card: { sig: "card(set) -> int", doc: "The number of elements set in a `bit_set`." },
    new: { sig: "new(T) -> ^T", doc: "Allocates a zeroed value of type `T` and returns a pointer to it." },
    make: { sig: "make(T, len, cap) -> T", doc: "Allocates and initialises a slice, dynamic array, or map." },
    delete: { sig: "delete(x)", doc: "Frees the memory of a slice, dynamic array, or map." },
    append: { sig: "append(&x, elems...) -> int", doc: "Appends elements to a dynamic array, returning the number of elements added." },
    pop: { sig: "pop(&x) -> T", doc: "Removes and returns the last element of a dynamic array." },
    pop_front: { sig: "pop_front(&x) -> T", doc: "Removes and returns the first element of a dynamic array." },
    unordered_remove: { sig: "unordered_remove(&x, index) -> T", doc: "Removes an element by swapping the last element into its place (O(1))." },
    ordered_remove: { sig: "ordered_remove(&x, index) -> T", doc: "Removes an element, preserving the order of the remaining elements." },
    remove_range: { sig: "remove_range(&x, lo, hi)", doc: "Removes a half-open range of elements from a dynamic array." },
    clear: { sig: "clear(&x)", doc: "Clears a dynamic array or map, setting its length to zero while keeping its capacity." },
    resize: { sig: "resize(&x, n)", doc: "Resizes a dynamic array to the requested element count." },
    reserve: { sig: "reserve(&x, n)", doc: "Reserves capacity for a dynamic array or map." },
    shrink: { sig: "shrink(&x)", doc: "Shrinks the capacity of a dynamic array or map down to its length." },
    inject_at: { sig: "inject_at(&x, index, elems...)", doc: "Inserts elements at an index, moving the following elements upwards." },
    assign_at: { sig: "assign_at(&x, index, elems...)", doc: "Assigns elements at an index, resizing the container if needed." },
    non_zero_append: { sig: "non_zero_append(&x, elems...) -> int", doc: "Appends only non-zero elements to a dynamic array." },
    non_zero_resize: { sig: "non_zero_resize(&x, n)", doc: "Resizes a dynamic array, setting new elements to non-zero default values." },
    assert: { sig: "assert(condition, message = \"\")", doc: "Asserts a condition at runtime, trapping if it is false." },
    panic: { sig: "panic(message)", doc: "Halts the program with the given message." },
    unimplemented: { sig: "unimplemented()", doc: "Marks a code path that is not yet implemented, trapping when reached." },
  };

  const TYPE_DOCS: Record<string, string> = {
    bool: "Boolean type. Possible values are `true` and `false`.",
    int: "The platform's natural signed integer type (at least pointer-sized). Default to `int` unless you need a specific size.",
    uint: "The platform's natural unsigned integer type.",
    uintptr: "An unsigned integer large enough to hold a pointer.",
    i8: "Signed 8-bit integer.", i16: "Signed 16-bit integer.",
    i32: "Signed 32-bit integer.", i64: "Signed 64-bit integer.",
    i128: "Signed 128-bit integer.",
    u8: "Unsigned 8-bit integer.", u16: "Unsigned 16-bit integer.",
    u32: "Unsigned 32-bit integer.", u64: "Unsigned 64-bit integer.",
    u128: "Unsigned 128-bit integer.",
    f16: "IEEE-754 16-bit floating-point number.",
    f32: "IEEE-754 32-bit floating-point number.",
    f64: "IEEE-754 64-bit floating-point number.",
    byte: "An alias for `u8`.",
    rune: "A distinct 32-bit integer representing a Unicode code point.",
    string: "An immutable UTF-8 string, stored as a pointer and a length.",
    cstring: "A C-style, zero-terminated string (`char const *`), used for foreign interop.",
    string16: "A UTF-16 string (pointer plus length).",
    cstring16: "A C-style, zero-terminated UTF-16 string (`wchar_t const *`).",
    rawptr: "An untyped raw pointer.",
    typeid: "A unique runtime identifier for a type.",
    any: "A runtime type-erased value holding a pointer to data and its `typeid`.",
    complex32: "A complex number made of two `f16` values.",
    complex64: "A complex number made of two `f32` values.",
    complex128: "A complex number made of two `f64` values.",
    quaternion64: "A quaternion made of four `f16` values.",
    quaternion128: "A quaternion made of four `f32` values.",
    quaternion256: "A quaternion made of four `f64` values.",
  };

  type Member = { n: string; d: string; doc: string; kind?: string };

  const MODULES: Record<string, { doc: string; members: Member[] }> = {
    "core:fmt": {
      doc: "Formatted input and output, analogous to C's printf and scanf.",
      members: [
        { n: "println", d: "println(args ...any)", doc: "Prints the arguments to stdout followed by a newline." },
        { n: "print", d: "print(args ...any)", doc: "Prints the arguments to stdout." },
        { n: "printf", d: "printf(format: string, args ...any)", doc: "Formats and prints to stdout using a format string." },
        { n: "printfln", d: "printfln(format: string, args ...any)", doc: "Like `printf` but appends a newline." },
        { n: "eprintln", d: "eprintln(args ...any)", doc: "Prints the arguments to stderr followed by a newline." },
        { n: "eprintf", d: "eprintf(format: string, args ...any)", doc: "Formats and prints to stderr." },
        { n: "fprintf", d: "fprintf(handle: io.Handle, format: string, args ...any)", doc: "Formats and writes to an I/O handle." },
        { n: "tprintf", d: "tprintf(format: string, args ...any) -> string", doc: "Formats into a temporary string backed by the context allocator." },
        { n: "sbprintf", d: "sbprintf(buf: ^strings.Builder, format: string, args ...any)", doc: "Formats into a strings.Builder." },
      ],
    },
    "core:os": {
      doc: "Operating-system interfaces: files, directories, environment and processes.",
      members: [
        { n: "args", d: "args: []string", doc: "The command-line arguments, starting with the program name." },
        { n: "exit", d: "exit(code: int) -> !", doc: "Terminates the program with the given exit code." },
        { n: "getenv", d: "getenv(key: string) -> string", doc: "Retrieves an environment variable." },
        { n: "setenv", d: "setenv(key, value: string) -> bool", doc: "Sets an environment variable." },
        { n: "read_entire_file", d: "read_entire_file(name: string) -> ([]byte, bool)", doc: "Reads a whole file into memory." },
        { n: "write_entire_file", d: "write_entire_file(name: string, data: []u8) -> bool", doc: "Writes data to a file, creating or truncating it." },
        { n: "open", d: "open(name: string) -> (^File, Error)", doc: "Opens a file for reading." },
        { n: "create", d: "create(name: string) -> (^File, Error)", doc: "Creates or truncates a file for writing." },
        { n: "remove", d: "remove(name: string) -> bool", doc: "Deletes a file or empty directory." },
        { n: "rename", d: "rename(old, new: string) -> bool", doc: "Renames a file or directory." },
        { n: "exists", d: "exists(name: string) -> bool", doc: "Reports whether a path exists." },
        { n: "is_dir", d: "is_dir(name: string) -> bool", doc: "Reports whether a path is a directory." },
        { n: "is_file", d: "is_file(name: string) -> bool", doc: "Reports whether a path is a regular file." },
        { n: "make_directory", d: "make_directory(name: string) -> Error", doc: "Creates a single directory." },
      ],
    },
    "core:strings": {
      doc: "Functions for manipulating UTF-8 strings, plus the strings.Builder type.",
      members: [
        { n: "clone", d: "clone(s: string) -> string", doc: "Allocates a copy of a string using the context allocator." },
        { n: "concatenate", d: "concatenate(a: []string, sep := \"\") -> string", doc: "Joins a slice of strings, optionally separated by `sep`." },
        { n: "join", d: "join(a: []string, sep: string) -> string", doc: "Concatenates the elements of a slice, placing `sep` between them." },
        { n: "split", d: "split(s, sep: string) -> []string", doc: "Splits a string on every occurrence of `sep`." },
        { n: "to_upper", d: "to_upper(s: string) -> string", doc: "Returns an uppercased, allocated copy of a string." },
        { n: "to_lower", d: "to_lower(s: string) -> string", doc: "Returns a lowercased, allocated copy of a string." },
        { n: "contains", d: "contains(s, substr: string) -> bool", doc: "Reports whether `substr` occurs within `s`." },
        { n: "has_prefix", d: "has_prefix(s, prefix: string) -> bool", doc: "Reports whether `s` begins with `prefix`." },
        { n: "has_suffix", d: "has_suffix(s, suffix: string) -> bool", doc: "Reports whether `s` ends with `suffix`." },
        { n: "index", d: "index(s, substr: string) -> int", doc: "The index of the first occurrence, or -1." },
        { n: "replace", d: "replace(s, old, new: string, n := -1) -> string", doc: "Replaces occurrences of `old` with `new`." },
        { n: "trim_space", d: "trim_space(s: string) -> string", doc: "Trims leading and trailing whitespace." },
        { n: "trim", d: "trim(s, cutset: string) -> string", doc: "Trims characters in `cutset` from both ends." },
        { n: "repeat", d: "repeat(s: string, count: int) -> string", doc: "Returns a new string with `s` repeated `count` times." },
        { n: "builder_make", d: "builder_make(allocator := context.allocator) -> Builder", doc: "Creates a new strings.Builder." },
        { n: "write_string", d: "write_string(b: ^Builder, s: string)", doc: "Appends a string to a Builder." },
        { n: "to_string", d: "to_string(b: ^Builder) -> string", doc: "Returns the Builder's contents as a string." },
      ],
    },
    "core:strconv": {
      doc: "Conversions between strings and numeric types.",
      members: [
        { n: "atoi", d: "atoi(s: string) -> (int, bool)", doc: "Parses a string to an int." },
        { n: "itoa", d: "itoa(i: int, allocator := context.allocator) -> string", doc: "Formats an int as a decimal string." },
        { n: "parse_int", d: "parse_int(s: string, base: int) -> (i64, bool)", doc: "Parses a signed integer with the given base." },
        { n: "parse_uint", d: "parse_uint(s: string, base: int) -> (u64, bool)", doc: "Parses an unsigned integer with the given base." },
        { n: "parse_f64", d: "parse_f64(s: string) -> (f64, bool)", doc: "Parses a string to an f64." },
        { n: "f64_to_string", d: "f64_to_string(f: f64) -> string", doc: "Formats an f64 as a string." },
      ],
    },
    "core:math": {
      doc: "Mathematical constants and functions.",
      members: [
        { n: "sqrt", d: "sqrt(x: f64) -> f64", doc: "The square root of x." },
        { n: "pow", d: "pow(x, y: f64) -> f64", doc: "x raised to the power y." },
        { n: "abs", d: "abs(x: f64) -> f64", doc: "The absolute value of x." },
        { n: "sin", d: "sin(x: f64) -> f64", doc: "The sine of x (radians)." },
        { n: "cos", d: "cos(x: f64) -> f64", doc: "The cosine of x (radians)." },
        { n: "tan", d: "tan(x: f64) -> f64", doc: "The tangent of x (radians)." },
        { n: "floor", d: "floor(x: f64) -> f64", doc: "The largest integer value not greater than x." },
        { n: "ceil", d: "ceil(x: f64) -> f64", doc: "The smallest integer value not less than x." },
        { n: "round", d: "round(x: f64) -> f64", doc: "x rounded to the nearest integer." },
        { n: "exp", d: "exp(x: f64) -> f64", doc: "e raised to the power x." },
        { n: "ln", d: "ln(x: f64) -> f64", doc: "The natural logarithm of x." },
        { n: "clamp", d: "clamp(x, lo, hi: f64) -> f64", doc: "Clamps x between lo and hi." },
        { n: "PI", d: "PI :: 3.141592653589793", doc: "The mathematical constant pi." },
        { n: "TAU", d: "TAU :: 6.283185307179586", doc: "The mathematical constant tau (2 * pi)." },
        { n: "E", d: "E :: 2.718281828459045", doc: "Euler's number." },
      ],
    },
    "core:math/rand": {
      doc: "Pseudo-random number generation.",
      members: [
        { n: "int_range", d: "int_range(low, high: int) -> int", doc: "A random int in the half-open range [low, high)." },
        { n: "float64", d: "float64() -> f64", doc: "A random f64 in [0, 1)." },
        { n: "bool", d: "bool() -> bool", doc: "A random boolean." },
        { n: "perm", d: "perm(n: int) -> []int", doc: "A random permutation of the integers [0, n)." },
        { n: "shuffle", d: "shuffle(array: []$T)", doc: "Randomly shuffles a slice in place." },
      ],
    },
    "core:slice": {
      doc: "Generic algorithms for slices.",
      members: [
        { n: "sort", d: "sort(array: []$T)", doc: "Sorts a slice in ascending order in place." },
        { n: "reverse_sort", d: "reverse_sort(array: []$T)", doc: "Sorts a slice in descending order in place." },
        { n: "sort_by", d: "sort_by(array: []$T, less: proc(a, b: T) -> bool)", doc: "Sorts a slice using a comparison procedure." },
        { n: "contains", d: "contains(array: []$T, value: T) -> bool", doc: "Reports whether a slice contains a value." },
        { n: "clone", d: "clone(a: []$T) -> []T", doc: "Allocates a copy of a slice." },
        { n: "reverse", d: "reverse(a: []$T) -> []T", doc: "Reverses a slice in place." },
      ],
    },
    "core:time": {
      doc: "Date and time handling.",
      members: [
        { n: "now", d: "now() -> Time", doc: "The current point in time." },
        { n: "since", d: "since(t: Time) -> Duration", doc: "The duration elapsed since `t`." },
        { n: "sleep", d: "sleep(d: Duration)", doc: "Suspends the current thread for the given duration." },
        { n: "Time", d: "Time :: struct { }", doc: "A point in time." },
        { n: "Duration", d: "Duration :: distinct i64", doc: "A span of time, measured in nanoseconds." },
        { n: "Second", d: "Second :: 1 * 1000 * 1000 * 1000", doc: "One second as a Duration." },
        { n: "Millisecond", d: "Millisecond :: 1 * 1000 * 1000", doc: "One millisecond as a Duration." },
      ],
    },
    "core:sort": {
      doc: "Deprecated sorting helpers; prefer `core:slice`.",
      members: [
        { n: "sort", d: "sort(array: []$T)", doc: "Sorts a slice in ascending order." },
        { n: "reverse_sort", d: "reverse_sort(array: []$T)", doc: "Sorts a slice in descending order." },
      ],
    },
    "core:bytes": {
      doc: "Functions for manipulating byte slices.",
      members: [
        { n: "Buffer", d: "Buffer :: struct { }", doc: "A growable byte buffer." },
        { n: "contains", d: "contains(b, subslice: []u8) -> bool", doc: "Reports whether `subslice` is within `b`." },
        { n: "split", d: "split(s, sep: []u8) -> [][]u8", doc: "Slices `s` on every occurrence of `sep`." },
        { n: "trim_space", d: "trim_space(b: []u8) -> []u8", doc: "Trims leading and trailing whitespace bytes." },
      ],
    },
    "core:io": {
      doc: "Basic interfaces to I/O primitives.",
      members: [
        { n: "Stream", d: "Stream :: struct { }", doc: "A generic I/O stream." },
        { n: "Reader", d: "Reader :: struct { }", doc: "An interface wrapping a Read procedure." },
        { n: "Writer", d: "Writer :: struct { }", doc: "An interface wrapping a Write procedure." },
        { n: "read_all", d: "read_all(r: Reader, buf: []u8) -> (int, Error)", doc: "Reads from a reader until it is exhausted." },
        { n: "write_all", d: "write_all(w: Writer, buf: []u8) -> (int, Error)", doc: "Writes the whole buffer to a writer." },
      ],
    },
    "core:mem": {
      doc: "Manual memory management utilities.",
      members: [
        { n: "copy", d: "copy(dst, src: rawptr, len: int)", doc: "Copies `len` bytes from `src` to `dst`." },
        { n: "zero", d: "zero(ptr: rawptr, len: int)", doc: "Zeroes `len` bytes at `ptr`." },
        { n: "set", d: "set(ptr: rawptr, value: i32, len: int)", doc: "Fills `len` bytes with `value`." },
        { n: "ptr_offset", d: "ptr_offset(ptr: ^$T, offset: int) -> ^T", doc: "Returns a pointer offset from `ptr` by `offset` elements." },
      ],
    },
    "core:reflect": {
      doc: "Runtime reflection over types and values.",
      members: [
        { n: "Type_Info", d: "Type_Info :: struct { }", doc: "Runtime type information." },
        { n: "type_info_of", d: "type_info_of(T: typeid) -> ^Type_Info", doc: "Returns the runtime type information for a type." },
      ],
    },
    "core:sync": {
      doc: "Synchronisation primitives for concurrent code.",
      members: [
        { n: "Mutex", d: "Mutex :: struct { }", doc: "A mutual-exclusion lock." },
        { n: "lock", d: "lock(m: ^Mutex)", doc: "Acquires a mutex." },
        { n: "unlock", d: "unlock(m: ^Mutex)", doc: "Releases a mutex." },
        { n: "Wait_Group", d: "Wait_Group :: struct { }", doc: "Waits for a collection of tasks to complete." },
      ],
    },
    "core:testing": {
      doc: "Automated testing support, driven by the `odin test` command.",
      members: [
        { n: "T", d: "T :: struct { }", doc: "The test context." },
        { n: "expect", d: "expect(t: ^T, condition: bool, message := \"\") -> bool", doc: "Asserts a condition within a test." },
        { n: "expectf", d: "expectf(t: ^T, condition: bool, format: string, args ...any) -> bool", doc: "Asserts a condition with a formatted message." },
      ],
    },
    "core:log": {
      doc: "Logging utilities.",
      members: [
        { n: "info", d: "info(args ...any)", doc: "Logs at the info level." },
        { n: "warn", d: "warn(args ...any)", doc: "Logs at the warning level." },
        { n: "error", d: "error(args ...any)", doc: "Logs at the error level." },
        { n: "debug", d: "debug(args ...any)", doc: "Logs at the debug level." },
      ],
    },
    "core:encoding/json": {
      doc: "JSON encoding and decoding.",
      members: [
        { n: "marshal", d: "marshal(v: any, allocator := context.allocator) -> ([]u8, Error)", doc: "Encodes a value to JSON." },
        { n: "unmarshal", d: "unmarshal(data: []u8, v: any) -> Error", doc: "Decodes JSON into a value." },
        { n: "Value", d: "Value :: union { }", doc: "A decoded JSON value." },
      ],
    },
    "core:unicode/utf8": {
      doc: "UTF-8 encoding, decoding, and rune iteration.",
      members: [
        { n: "rune_count", d: "rune_count(s: string) -> int", doc: "The number of runes in a UTF-8 string." },
        { n: "string_to_runes", d: "string_to_runes(s: string) -> []rune", doc: "Decodes a UTF-8 string into runes." },
        { n: "runes_to_string", d: "runes_to_string(runes: []rune) -> string", doc: "Encodes runes as a UTF-8 string." },
      ],
    },
    "base:runtime": {
      doc: "The core runtime: allocators, contexts, and type information.",
      members: [
        { n: "Allocator", d: "Allocator :: struct { }", doc: "The interface used to allocate memory." },
        { n: "Type_Info", d: "Type_Info :: struct { }", doc: "Runtime type information." },
      ],
    },
    "base:intrinsics": {
      doc: "Low-level, compiler-specific procedures and types.",
      members: [
        { n: "type_is_integer", d: "type_is_integer(T: typeid) -> bool", doc: "Reports whether T is an integer type." },
        { n: "count_ones", d: "count_ones(x: $T) -> int", doc: "The number of set bits in x." },
        { n: "count_leading_zeros", d: "count_leading_zeros(x: $T) -> int", doc: "The number of leading zero bits in x." },
        { n: "reverse_bits", d: "reverse_bits(x: $T) -> T", doc: "Reverses the bit order of x." },
        { n: "byte_swap", d: "byte_swap(x: $T) -> T", doc: "Reverses the byte order of x." },
        { n: "mem_copy", d: "mem_copy(dst, src: rawptr, len: int)", doc: "Copies bytes of memory." },
        { n: "overflow_add", d: "overflow_add(a, b: $T) -> (T, bool)", doc: "Adds with overflow detection." },
        { n: "trap", d: "trap()", doc: "Immediately traps the program." },
        { n: "expect", d: "expect(cond: bool, value: $T) -> T", doc: "Hints the branch predictor and returns value." },
      ],
    },
  };

  const STDLIB_TOP = Object.keys(MODULES);

  const lastSegment = (key: string) => {
    const seg = key.split("/").pop() as string;
    return seg.includes(":") ? (seg.split(":").pop() as string) : seg;
  };

  const moduleFor = (name: string) => {
    if (MODULES[name]) return MODULES[name];
    for (const key in MODULES) {
      if (lastSegment(key) === name) return MODULES[key];
    }
    return undefined;
  };

  // ────────────────────────────────────────────────────────────────────
  //  Snippets
  // ────────────────────────────────────────────────────────────────────

  const SNIPPETS: { label: string; detail: string; insert: string }[] = [
    { label: "package main", detail: "Main package boilerplate", insert: 'package main\n\nimport "core:fmt"\n\nmain :: proc() {\n\tfmt.println("Hellope!")\n}\n' },
    { label: "import", detail: "Import a package", insert: 'import "${1:core:fmt}"' },
    { label: "main", detail: "Main procedure", insert: "main :: proc() {\n\t${0}\n}" },
    { label: "proc", detail: "Procedure", insert: "${1:name} :: proc(${2:params})${3: -> ${4:int}} {\n\t${0}\n}" },
    { label: "proc-multi", detail: "Procedure with multiple results", insert: "${1:name} :: proc(${2:params}) -> (${3:a: int, b: int}) {\n\t${0:return a, b}\n}" },
    { label: "struct", detail: "Struct declaration", insert: "${1:Name} :: struct {\n\t${2:field}: ${3:int},\n}" },
    { label: "enum", detail: "Enum declaration", insert: "${1:Name} :: enum {\n\t${2:A},\n\t${3:B},\n}" },
    { label: "union", detail: "Union declaration", insert: "${1:Name} :: union {\n\t${2:A},\n\t${3:B},\n}" },
    { label: "bit_set", detail: "Bit set declaration", insert: "${1:Name} :: bit_set[${2:Element}]" },
    { label: "map", detail: "Map type", insert: "map[${1:string}]${2:int}" },
    { label: "make-map", detail: "Allocate a map", insert: "m := make(map[${1:string}]${2:int})\ndefer delete(m)" },
    { label: "make-slice", detail: "Allocate a slice", insert: "${1:s} := make([]${2:int}, ${3:0})" },
    { label: "dynamic", detail: "Dynamic array", insert: "${1:x}: [dynamic]${2:int}\ndefer delete(${1:x})" },
    { label: "if", detail: "If statement", insert: "if ${1:cond} {\n\t${0}\n}" },
    { label: "if-else", detail: "If-else statement", insert: "if ${1:cond} {\n\t${2}\n} else {\n\t${0}\n}" },
    { label: "if-init", detail: "If with initial statement", insert: "if ${1:x} := ${2:foo()}; ${1:x} ${3:< 0} {\n\t${0}\n}" },
    { label: "for", detail: "C-style for loop", insert: "for ${1:i} := 0; ${1:i} < ${2:n}; ${1:i} += 1 {\n\t${0}\n}" },
    { label: "for-in", detail: "Range-based for loop", insert: "for ${1:item} in ${2:collection} {\n\t${0}\n}" },
    { label: "for-in-index", detail: "Range-based for loop with index", insert: "for ${1:item}, ${2:index} in ${3:collection} {\n\t${0}\n}" },
    { label: "for-range", detail: "Range loop", insert: "for ${1:i} in 0..<${2:n} {\n\t${0}\n}" },
    { label: "while", detail: "Condition-only loop", insert: "for ${1:cond} {\n\t${0}\n}" },
    { label: "switch", detail: "Switch statement", insert: "switch ${1:x} {\ncase ${2:value}:\n\t${3}\ncase:\n\t${0}\n}" },
    { label: "switch-type", detail: "Type switch (union)", insert: "switch ${1:v} in ${2:value} {\ncase ${3:Type}:\n\t${0}\ncase:\n}" },
    { label: "when", detail: "Compile-time conditional", insert: "when ${1:ODIN_OS == .Windows} {\n\t${2}\n} else {\n\t${0}\n}" },
    { label: "defer", detail: "Defer statement", insert: "defer ${1:statement}" },
    { label: "test", detail: "Test procedure", insert: "@(test)\n${1:name}_test :: proc(t: ^testing.T) {\n\t${0}\n}" },
    { label: "assert", detail: "Assertion", insert: "assert(${1:condition}${2:, \"message\"})" },
    { label: "foreign", detail: "Foreign import block", insert: 'foreign import ${1:lib} "${2:libname}" {\n\t${3:proc_name} :: proc "c" ()\n}' },
    { label: "println", detail: "Print a line", insert: 'fmt.println(${0})' },
    { label: "printf", detail: "Formatted print", insert: 'fmt.printf("${1}%v\\n", ${2})' },
    { label: "bit_set-ops", detail: "Bit set membership", insert: "${1:.Value} in ${2:set}" },
  ];

  // ────────────────────────────────────────────────────────────────────
  //  1. Register language
  // ────────────────────────────────────────────────────────────────────

  monaco.languages.register({
    id: ODIN_LANG_ID,
    extensions: [".odin"],
    aliases: ["Odin", "odin"],
    mimetypes: ["text/x-odin"],
  });

  // ────────────────────────────────────────────────────────────────────
  //  2. Monarch tokenizer
  // ────────────────────────────────────────────────────────────────────

  monaco.languages.setMonarchTokensProvider(ODIN_LANG_ID, {
    defaultToken: "",
    tokenPostfix: ".odin",

    keywords: ODIN_KEYWORDS,
    typeKeywords: ODIN_TYPES,
    constants: ODIN_CONSTANTS,
    builtins: ODIN_BUILTINS,

    operators: [
      "+", "-", "*", "/", "%", "%%",
      "&", "|", "^", "~", "&~",
      "<<", ">>", "<<=", ">>=",
      "+=", "-=", "*=", "/=", "%=", "%%=",
      "&=", "|=", "^=", "~=", "&~=",
      "==", "!=", "<", ">", "<=", ">=",
      "&&", "||", "!",
      "=", ":=", "::", ":", "->",
      "..", "..<", "..=", "**", "?", "@", "#",
    ],

    symbols: /[=><!~?:&|+\-*/^%#@]+/,
    escapes:
      /\\(?:[abefnrtv\\'"0]|x[0-9A-Fa-f]{2}|u[0-9A-Fa-f]{4}|U[0-9A-Fa-f]{8})/,

    tokenizer: {
      root: [
        // Directives: #assert, #soa, #partial, #+feature, #+build, ...
        [/#\+?\w+/, "keyword.directive"],

        // Attributes: @(export), @(link_name="...")
        [/@\(/, { token: "annotation", next: "@attribute" }],

        // Comments
        [/\/\/.*$/, "comment"],
        [/\/\*/, "comment", "@comment"],

        // Identifiers and keywords
        [
          /[a-zA-Z_]\w*/,
          {
            cases: {
              "@keywords": "keyword",
              "@typeKeywords": "type",
              "@constants": "constant",
              "@builtins": "predefined",
              "@default": "identifier",
            },
          },
        ],

        { include: "@whitespace" },

        // Multi-line strings
        [/"""/, "string", "@string_multi_double"],
        [/```/, "string", "@string_multi_raw"],

        // Strings and characters
        [/"/, "string", "@string_double"],
        [/'/, "string", "@string_single"],
        [/`/, "string", "@string_raw"],

        // Numbers
        [/0[xX][0-9a-fA-F][0-9a-fA-F_]*/, "number.hex"],
        [/0[hH][0-9a-fA-F][0-9a-fA-F_]*/, "number.hex"],
        [/0[bB][01][01_]*/, "number.binary"],
        [/0[oO][0-7][0-7_]*/, "number.octal"],
        [/\d[\d_]*\.[\d_]+([eE][\-+]?\d+)?/, "number.float"],
        [/\d[\d_]*[eE][\-+]?\d+/, "number.float"],
        [/\d[\d_]*/, "number"],

        // Delimiters
        [/[{}()[\]]/, "@brackets"],
        [/[,;]/, "delimiter"],
        [/\./, "delimiter"],

        // Operators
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

      comment: [
        [/[^/*]+/, "comment"],
        [/\*\//, "comment", "@pop"],
        [/[/*]/, "comment"],
      ],

      attribute: [
        [/[^()"]+/, "annotation"],
        [/"[^"]*"/, "string"],
        [/\(/, "annotation"],
        [/\)/, "annotation", "@pop"],
      ],

      string_double: [
        [/[^\\"]+/, "string"],
        [/@escapes/, "string.escape"],
        [/\\./, "string.escape.invalid"],
        [/"/, "string", "@pop"],
      ],

      string_single: [
        [/[^\\']+/, "string"],
        [/@escapes/, "string.escape"],
        [/\\./, "string.escape.invalid"],
        [/'/, "string", "@pop"],
      ],

      string_raw: [
        [/[^`]+/, "string"],
        [/`/, "string", "@pop"],
      ],

      string_multi_double: [
        [/[^"]+/, "string"],
        [/"""/, "string", "@pop"],
        [/"/, "string"],
      ],

      string_multi_raw: [
        [/[^`]+/, "string"],
        [/```/, "string", "@pop"],
        [/`/, "string"],
      ],
    },
  } as any);

  // ────────────────────────────────────────────────────────────────────
  //  3. Language configuration
  // ────────────────────────────────────────────────────────────────────

  monaco.languages.setLanguageConfiguration(ODIN_LANG_ID, {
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
      { open: '"', close: '"', notIn: ["string"] },
      { open: "'", close: "'", notIn: ["string", "comment"] },
      { open: "`", close: "`", notIn: ["string", "comment"] },
    ],
    surroundingPairs: [
      { open: "{", close: "}" },
      { open: "[", close: "]" },
      { open: "(", close: ")" },
      { open: '"', close: '"' },
      { open: "'", close: "'" },
      { open: "`", close: "`" },
    ],
    indentationRules: {
      increaseIndentPattern: /^.*\{[^}"']*$/,
      decreaseIndentPattern: /^\s*\}/,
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

  // ────────────────────────────────────────────────────────────────────
  //  4. Symbol indexing
  // ────────────────────────────────────────────────────────────────────

  type OdinSymbol = {
    name: string;
    kind: string;
    line: number;
    col: number;
    detail: string;
    doc?: string;
    params?: string;
    returnType?: string;
  };

  function extractDocComment(lines: string[], lineIndex: number): string {
    const docs: string[] = [];
    let i = lineIndex - 1;
    while (i >= 0) {
      const t = lines[i].trim();
      if (t.startsWith("//")) {
        docs.unshift(t.replace(/^\/\/\/?/, "").trim());
        i--;
      } else {
        break;
      }
    }
    return docs.join("\n");
  }

  const PROC_RE =
    /^\s*(?:@\([^)]*\)\s*)?([A-Za-z_]\w*)\s*::\s*proc\b\s*(?:"[^"]*"\s*)?\(([^)]*)\)\s*(?:->\s*([^{]+?))?\s*\{/;
  const PROC_TYPE_RE = /^\s*([A-Za-z_]\w*)\s*::\s*proc\b/;
  const STRUCT_RE = /^\s*([A-Za-z_]\w*)\s*::\s*struct\b/;
  const ENUM_RE = /^\s*([A-Za-z_]\w*)\s*::\s*enum\b/;
  const UNION_RE = /^\s*([A-Za-z_]\w*)\s*::\s*union\b/;
  const BIT_FIELD_RE = /^\s*([A-Za-z_]\w*)\s*::\s*bit_field\b/;
  const BIT_SET_RE = /^\s*([A-Za-z_]\w*)\s*::\s*bit_set\b/;
  const MAP_RE = /^\s*([A-Za-z_]\w*)\s*::\s*map\b/;
  const DISTINCT_RE = /^\s*([A-Za-z_]\w*)\s*::\s*distinct\b/;
  const DECL_RE = /^\s*([A-Za-z_]\w*)\s*::\s*(\S.*)$/;
  // Package-level variable declarations only (`name: Type`, no indentation),
  // so struct fields and locals are not reported as top-level symbols.
  const VAR_RE = /^([A-Za-z_]\w*)\s*:\s*([^=:]+?)\s*(?:=|$)/;

  function parseSymbols(model: Monaco.editor.ITextModel): OdinSymbol[] {
    const lines = model.getLinesContent();
    const symbols: OdinSymbol[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].replace(/\/\/.*$/, "");
      let m: RegExpMatchArray | null;

      if ((m = PROC_RE.exec(line))) {
        const params = m[2].trim();
        const ret = (m[3] || "").trim();
        symbols.push({
          name: m[1],
          kind: "procedure",
          line: i + 1,
          col: line.indexOf(m[1]) + 1,
          detail: `proc ${m[1]}(${params})${ret ? " -> " + ret : ""}`,
          params,
          returnType: ret,
          doc: extractDocComment(lines, i),
        });
        continue;
      }
      if ((m = STRUCT_RE.exec(line))) {
        symbols.push({ name: m[1], kind: "struct", line: i + 1, col: line.indexOf(m[1]) + 1, detail: `struct ${m[1]}`, doc: extractDocComment(lines, i) });
        continue;
      }
      if ((m = ENUM_RE.exec(line))) {
        symbols.push({ name: m[1], kind: "enum", line: i + 1, col: line.indexOf(m[1]) + 1, detail: `enum ${m[1]}`, doc: extractDocComment(lines, i) });
        continue;
      }
      if ((m = UNION_RE.exec(line))) {
        symbols.push({ name: m[1], kind: "union", line: i + 1, col: line.indexOf(m[1]) + 1, detail: `union ${m[1]}`, doc: extractDocComment(lines, i) });
        continue;
      }
      if ((m = BIT_FIELD_RE.exec(line))) {
        symbols.push({ name: m[1], kind: "bit_field", line: i + 1, col: line.indexOf(m[1]) + 1, detail: `bit_field ${m[1]}`, doc: extractDocComment(lines, i) });
        continue;
      }
      if ((m = BIT_SET_RE.exec(line))) {
        symbols.push({ name: m[1], kind: "bit_set", line: i + 1, col: line.indexOf(m[1]) + 1, detail: `bit_set ${m[1]}`, doc: extractDocComment(lines, i) });
        continue;
      }
      if ((m = MAP_RE.exec(line))) {
        symbols.push({ name: m[1], kind: "map", line: i + 1, col: line.indexOf(m[1]) + 1, detail: `map ${m[1]}`, doc: extractDocComment(lines, i) });
        continue;
      }
      if ((m = DISTINCT_RE.exec(line))) {
        symbols.push({ name: m[1], kind: "distinct", line: i + 1, col: line.indexOf(m[1]) + 1, detail: `distinct ${m[1]}`, doc: extractDocComment(lines, i) });
        continue;
      }
      if ((m = PROC_TYPE_RE.exec(line))) {
        symbols.push({ name: m[1], kind: "proctype", line: i + 1, col: line.indexOf(m[1]) + 1, detail: `proc type ${m[1]}`, doc: extractDocComment(lines, i) });
        continue;
      }
      if ((m = DECL_RE.exec(line))) {
        const rhs = m[2].trim();
        const isType = /^(?:\[|\^|#|matrix\b|proc\b)/.test(rhs) || ODIN_TYPES.includes(rhs.split(/\s/)[0]);
        symbols.push({
          name: m[1],
          kind: isType ? "type" : "constant",
          line: i + 1,
          col: line.indexOf(m[1]) + 1,
          detail: line.trim(),
          doc: extractDocComment(lines, i),
        });
        continue;
      }
      if ((m = VAR_RE.exec(line))) {
        symbols.push({
          name: m[1],
          kind: "variable",
          line: i + 1,
          col: line.indexOf(m[1]) + 1,
          detail: `${m[1]}: ${m[2].trim()}`,
          doc: extractDocComment(lines, i),
        });
      }
    }
    return symbols;
  }

  // Locals: `x :=`, `x: Type`, for-loop variables, and parameters. Used for
  // completion and hover only (not the outline).
  function parseLocals(model: Monaco.editor.ITextModel) {
    const lines = model.getLinesContent();
    const out: { name: string; detail: string; line: number; col: number }[] = [];
    const seen = new Set<string>();
    const add = (name: string, detail: string, line: number, col: number) => {
      if (!name || ["for", "in", "if", "when", "else", "defer", "return"].includes(name)) return;
      const key = name + ":" + line;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ name, detail, line, col });
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].replace(/\/\/.*$/, "");
      let m: RegExpExecArray | null;

      const shortRe = /\b([A-Za-z_]\w*)\s*:=/g;
      while ((m = shortRe.exec(line)) !== null) {
        add(m[1], `${m[1]} := ...`, i + 1, line.indexOf(m[1]) + 1);
      }

      const typedRe = /(?:^|[,({[]\s*)\b([A-Za-z_]\w*)\s*:\s*[A-Za-z_]\w*/g;
      while ((m = typedRe.exec(line)) !== null) {
        add(m[1], `${m[1]}: ...`, i + 1, line.indexOf(m[1]) + 1);
      }

      const forRe = /\bfor\s+&?([A-Za-z_]\w*)(?:\s*,\s*&?([A-Za-z_]\w*))?\s+(?:in|[=:])/g;
      while ((m = forRe.exec(line)) !== null) {
        add(m[1], `for ${m[1]}`, i + 1, line.indexOf(m[1]) + 1);
        if (m[2]) add(m[2], `for ${m[2]}`, i + 1, line.indexOf(m[2]) + 1);
      }
    }
    return out;
  }

  // ────────────────────────────────────────────────────────────────────
  //  5. Scope-aware binding resolution (definition + rename)
  // ────────────────────────────────────────────────────────────────────

  const resolveBinding = (
    model: Monaco.editor.ITextModel,
    position: Monaco.Position,
  ) => {
    const word = model.getWordAtPosition(position);
    if (!word) return null;
    const name = word.word;

    const lines = model.getLinesContent();
    const lineStart: number[] = [];
    let total = 0;
    for (let i = 0; i < lines.length; i++) {
      lineStart.push(total);
      total += lines[i].length + 1;
    }
    const at = (line: number, col: number) => lineStart[line] + col;
    const isTypeBody = (prefix: string) =>
      /\b(struct|enum|union|bit_field|bit_set|matrix)\b/.test(prefix);

    type Scope = { start: number; end: number; type: boolean; names: Set<string> };
    const scopes: Scope[] = [];
    const open: Scope[] = [];
    for (let i = 0; i < lines.length; i++) {
      for (let c = 0; c < lines[i].length; c++) {
        if (lines[i][c] === "{") {
          const scope: Scope = {
            start: at(i, c),
            end: Infinity,
            type: isTypeBody(lines[i].slice(0, c)),
            names: new Set<string>(),
          };
          scopes.push(scope);
          open.push(scope);
        } else if (lines[i][c] === "}") {
          const scope = open.pop();
          if (scope) scope.end = at(i, c);
        }
      }
    }
    const eof = at(lines.length - 1, lines[lines.length - 1].length);
    for (const scope of open) scope.end = eof;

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
        if (scope.start <= offset && offset <= scope.end && scope.names.has(name)) {
          if (!found || scope.start > found.start) found = scope;
        }
      }
      return found;
    };
    const nextScope = (offset: number) => {
      let found: Scope | undefined;
      for (const scope of scopes) {
        if (scope.start >= offset && (!found || scope.start < found.start)) found = scope;
      }
      return found;
    };

    // Local declarations: `name ::`, `name :=`, `name: Type`, `for name`,
    // `for _, name`, and parameters (`name Type`, preceded by `(` or `,`).
    const declaration = new RegExp(
      "\\b" + esc(name) + "\\s*::" +
        "|\\b" + esc(name) + "\\s*:=" +
        "|\\b" + esc(name) + "\\s*:(?![:=])" +
        "|\\bfor\\s+&?" + esc(name) + "\\b" +
        "|,\\s*&?" + esc(name) + "\\s+in\\b" +
        "|(?:[(,]\\s*)" + esc(name) + "\\s+[A-Za-z_\\[\\^&]",
      "g",
    );
    const declarations: { start: number; end: number; scope?: Scope }[] = [];
    for (let i = 0; i < lines.length; i++) {
      declaration.lastIndex = 0;
      let m;
      while ((m = declaration.exec(lines[i])) !== null) {
        const before = lines[i].slice(0, m.index).replace(/\s+$/, "");
        const isParam =
          /^[(,]/.test(m[0]) || before.endsWith("(") || before.endsWith(",");
        const owner = isParam ? nextScope(at(i, m.index)) : enclosing(at(i, m.index));
        const scope = owner && !owner.type ? owner : undefined;
        if (scope) scope.names.add(name);
        declarations.push({ start: at(i, m.index), end: at(i, m.index) + m[0].length, scope });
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
      occurrence.lastIndex = 0;
      let m;
      while ((m = occurrence.exec(lines[i])) !== null) {
        const start = at(i, m.index);
        const end = start + name.length;
        const scope = resolve(start, end);
        if ((scope ? scope.start : -1) !== targetStart) continue;
        if (targetStart !== -1) {
          const before = lines[i].slice(0, m.index).replace(/\s+$/, "");
          if (before.endsWith(".") || before.endsWith("^")) continue;
        }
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
      local: targetStart !== -1,
      declaration: declarationRange,
      occurrences,
    };
  };

  // ────────────────────────────────────────────────────────────────────
  //  6. Completion provider
  // ────────────────────────────────────────────────────────────────────

  monaco.languages.registerCompletionItemProvider(ODIN_LANG_ID, {
    triggerCharacters: [".", '"', "@", "#"],
    provideCompletionItems(model, position) {
      const textUntil = model.getValueInRange({
        startLineNumber: position.lineNumber,
        startColumn: 1,
        endLineNumber: position.lineNumber,
        endColumn: position.column,
      });
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };
      const CIK = monaco.languages.CompletionItemKind;
      const suggestions: any[] = [];

      // ── Import path completion ──
      const importMatch = textUntil.match(/\bimport\s+(?:[A-Za-z_]\w*\s+)?"([^"]*)$/);
      if (importMatch) {
        const typed = importMatch[1];
        const modRange = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: position.column - typed.length,
          endColumn: position.column,
        };
        STDLIB_TOP.forEach((mod) => {
          suggestions.push({
            label: mod,
            kind: CIK.Module,
            insertText: mod,
            detail: "Odin library package",
            documentation: MODULES[mod].doc,
            range: modRange,
            sortText: "0_" + mod,
          });
        });
        return { suggestions };
      }

      // ── Member access (module.member) ──
      const dotMatch = textUntil.match(/\b([A-Za-z_]\w*)\.(\w*)$/);
      if (dotMatch) {
        const typed = dotMatch[2] || "";
        const dotRange = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: position.column - typed.length,
          endColumn: position.column,
        };
        const mod = moduleFor(dotMatch[1]);
        if (mod) {
          mod.members.forEach((mem) => {
            const kindMap: Record<string, any> = {
              Function: CIK.Function,
              Type: CIK.Struct,
              Constant: CIK.Constant,
              Variable: CIK.Variable,
            };
            suggestions.push({
              label: mem.n,
              kind: kindMap[mem.kind ?? "Function"] ?? CIK.Function,
              insertText: mem.n,
              detail: mem.d,
              documentation: { value: mem.doc },
              range: dotRange,
            });
          });
          return { suggestions };
        }
      }

      // ── Snippets ──
      SNIPPETS.forEach((s) => {
        suggestions.push({
          label: s.label,
          kind: CIK.Snippet,
          insertText: s.insert,
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          detail: s.detail + " (snippet)",
          range,
          sortText: "1_" + s.label,
        });
      });

      // ── Keywords ──
      ODIN_KEYWORDS.forEach((kw) => {
        const info = KEYWORD_DOCS[kw];
        suggestions.push({
          label: kw,
          kind: CIK.Keyword,
          insertText: kw,
          detail: info ? info.sig : "keyword",
          documentation: info ? { value: info.doc } : undefined,
          range,
          sortText: "3_" + kw,
        });
      });

      // ── Types ──
      ODIN_TYPES.forEach((t) => {
        suggestions.push({
          label: t,
          kind: CIK.TypeParameter,
          insertText: t,
          detail: `type ${t}`,
          documentation: TYPE_DOCS[t] ? { value: TYPE_DOCS[t] } : undefined,
          range,
          sortText: "4_" + t,
        });
      });

      // ── Constants ──
      ODIN_CONSTANTS.forEach((c) => {
        suggestions.push({
          label: c,
          kind: CIK.Constant,
          insertText: c,
          range,
          sortText: "5_" + c,
        });
      });

      // ── Built-in procedures ──
      ODIN_BUILTINS.forEach((b) => {
        const info = BUILTIN_DOCS[b];
        suggestions.push({
          label: b,
          kind: CIK.Function,
          insertText: b + "($0)",
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          detail: info ? info.sig : "built-in",
          documentation: info ? { value: info.doc } : undefined,
          range,
          sortText: "2_" + b,
        });
      });

      // ── Standard library modules ──
      STDLIB_TOP.forEach((mod) => {
        suggestions.push({
          label: mod,
          kind: CIK.Module,
          insertText: mod,
          detail: "Odin library package",
          documentation: MODULES[mod].doc,
          range,
          sortText: "6_" + mod,
        });
      });

      // ── Locals ──
      const seenLocal = new Set<string>();
      parseLocals(model).forEach((loc) => {
        if (seenLocal.has(loc.name)) return;
        seenLocal.add(loc.name);
        suggestions.push({
          label: loc.name,
          kind: CIK.Variable,
          insertText: loc.name,
          detail: loc.detail,
          documentation: { value: `_Defined at line ${loc.line}_` },
          range,
          sortText: "0_" + loc.name,
        });
      });

      // ── File symbols ──
      parseSymbols(model).forEach((sym) => {
        let kind = CIK.Variable;
        if (sym.kind === "procedure") kind = CIK.Function;
        else if (sym.kind === "struct") kind = CIK.Struct;
        else if (sym.kind === "enum") kind = CIK.Enum;
        else if (sym.kind === "union") kind = CIK.Struct;
        else if (sym.kind === "bit_field") kind = CIK.Struct;
        else if (sym.kind === "bit_set") kind = CIK.Struct;
        else if (sym.kind === "map") kind = CIK.Struct;
        else if (sym.kind === "type" || sym.kind === "distinct" || sym.kind === "proctype")
          kind = CIK.Interface;
        else if (sym.kind === "constant") kind = CIK.Constant;
        suggestions.push({
          label: sym.name,
          kind,
          insertText: sym.kind === "procedure" ? sym.name + "(${1})" : sym.name,
          insertTextRules:
            sym.kind === "procedure"
              ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet
              : undefined,
          detail: sym.detail,
          documentation: sym.doc ? { value: sym.doc } : undefined,
          range,
          sortText: "0_" + sym.name,
        });
      });

      return { suggestions };
    },
  });

  // ────────────────────────────────────────────────────────────────────
  //  7. Hover provider
  // ────────────────────────────────────────────────────────────────────

  monaco.languages.registerHoverProvider(ODIN_LANG_ID, {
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

      // module.member
      const lineContent = model.getLineContent(position.lineNumber);
      const before = lineContent.substring(0, word.startColumn - 1);
      const modMatch = before.match(/([A-Za-z_]\w*)\.$/);
      if (modMatch) {
        const mod = moduleFor(modMatch[1]);
        const mem = mod?.members.find((m) => m.n === token);
        if (mod && mem) {
          return {
            range: hoverRange,
            contents: [
              { value: "```odin\n" + mem.d + "\n```" },
              { value: mem.doc },
            ],
          };
        }
      }

      // Keyword
      if (KEYWORD_DOCS[token]) {
        const info = KEYWORD_DOCS[token];
        return {
          range: hoverRange,
          contents: [
            { value: "```odin\n" + info.sig + "\n```" },
            { value: info.doc },
            { value: "_keyword_" },
          ],
        };
      }

      // Built-in procedure
      if (BUILTIN_DOCS[token]) {
        const info = BUILTIN_DOCS[token];
        return {
          range: hoverRange,
          contents: [
            { value: "```odin\n" + info.sig + "\n```" },
            { value: info.doc },
          ],
        };
      }

      // Type
      if (ODIN_TYPES.includes(token)) {
        return {
          range: hoverRange,
          contents: [
            { value: "```odin\n(type) " + token + "\n```" },
            { value: TYPE_DOCS[token] ?? `Built-in type \`${token}\`` },
          ],
        };
      }

      // Compile-time constant
      if (ODIN_CONSTANTS.includes(token)) {
        return {
          range: hoverRange,
          contents: [
            { value: "```odin\n" + token + "\n```" },
            { value: "Built-in constant." },
          ],
        };
      }

      // Standard library module
      const mod = moduleFor(token);
      if (mod) {
        return {
          range: hoverRange,
          contents: [
            { value: "```odin\npackage " + token + "\n```" },
            { value: mod.doc },
          ],
        };
      }

      // Local
      const loc = parseLocals(model).find((s) => s.name === token);
      if (loc) {
        return {
          range: hoverRange,
          contents: [
            { value: "```odin\n" + loc.detail + "\n```" },
            { value: `_Defined at line ${loc.line}_` },
          ],
        };
      }

      // File symbol
      const sym = parseSymbols(model).find((s) => s.name === token);
      if (sym) {
        const contents: { value: string }[] = [
          { value: "```odin\n" + sym.detail + "\n```" },
        ];
        if (sym.doc) contents.push({ value: sym.doc });
        contents.push({ value: `_Defined at line ${sym.line}_` });
        return { range: hoverRange, contents };
      }

      return null;
    },
  });

  // ────────────────────────────────────────────────────────────────────
  //  8. Definition provider
  // ────────────────────────────────────────────────────────────────────

  monaco.languages.registerDefinitionProvider(ODIN_LANG_ID, {
    provideDefinition(model, position) {
      const binding = resolveBinding(model, position);
      if (binding && binding.local) {
        if (!binding.declaration) return null;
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
          range: new monaco.Range(sym.line, sym.col, sym.line, sym.col + sym.name.length),
        };
      }
      return null;
    },
  });

  // ────────────────────────────────────────────────────────────────────
  //  9. Rename provider
  // ────────────────────────────────────────────────────────────────────

  monaco.languages.registerRenameProvider(ODIN_LANG_ID, {
    provideRenameEdits(model, position, newName) {
      const binding = resolveBinding(model, position);
      if (!binding) return null;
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
      if (ODIN_KEYWORDS.includes(word.word))
        return { rejectReason: "Cannot rename a keyword." };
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

  // ────────────────────────────────────────────────────────────────────
  //  10. Document symbol provider (outline)
  // ────────────────────────────────────────────────────────────────────

  monaco.languages.registerDocumentSymbolProvider(ODIN_LANG_ID, {
    provideDocumentSymbols(model) {
      const SK = monaco.languages.SymbolKind;
      return parseSymbols(model).map((sym) => {
        let kind = SK.Variable;
        if (sym.kind === "procedure") kind = SK.Function;
        else if (sym.kind === "struct" || sym.kind === "bit_field" || sym.kind === "map")
          kind = SK.Struct;
        else if (sym.kind === "enum") kind = SK.Enum;
        else if (sym.kind === "union") kind = SK.Struct;
        else if (sym.kind === "bit_set") kind = SK.Enum;
        else if (sym.kind === "type" || sym.kind === "distinct" || sym.kind === "proctype")
          kind = SK.Interface;
        else if (sym.kind === "constant") kind = SK.Constant;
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
          range: selectionRange,
          selectionRange,
        };
      });
    },
  });

  // ────────────────────────────────────────────────────────────────────
  //  11. Signature help provider
  // ────────────────────────────────────────────────────────────────────

  function splitParams(params: string): string[] {
    const out: string[] = [];
    let depth = 0;
    let cur = "";
    for (const ch of params) {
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
    return out.filter(Boolean);
  }

  monaco.languages.registerSignatureHelpProvider(ODIN_LANG_ID, {
    signatureHelpTriggerCharacters: ["(", ","],
    provideSignatureHelp(model, position) {
      const textUntil = model.getValueInRange({
        startLineNumber: 1,
        startColumn: 1,
        endLineNumber: position.lineNumber,
        endColumn: position.column,
      });

      let depth = 0;
      let funcEnd = -1;
      let activeParam = 0;
      for (let i = textUntil.length - 1; i >= 0; i--) {
        const c = textUntil[i];
        if (c === ")") depth++;
        else if (c === "(") {
          if (depth === 0) {
            funcEnd = i;
            break;
          }
          depth--;
        } else if (c === "," && depth === 0) activeParam++;
      }
      if (funcEnd < 0) return null;

      const nameMatch = textUntil.substring(0, funcEnd).match(/([A-Za-z_]\w*)\s*$/);
      if (!nameMatch) return null;
      const funcName = nameMatch[1];

      const sym = parseSymbols(model).find(
        (s) => s.name === funcName && s.kind === "procedure",
      );
      if (sym) {
        const params = splitParams(sym.params || "");
        return {
          value: {
            signatures: [
              {
                label: `${sym.name}(${sym.params || ""})${sym.returnType ? " -> " + sym.returnType : ""}`,
                parameters: params.map((p) => ({ label: p })),
                documentation: sym.doc || `Defined at line ${sym.line}`,
              },
            ],
            activeSignature: 0,
            activeParameter: Math.min(activeParam, Math.max(0, params.length - 1)),
          },
          dispose() {},
        };
      }

      const info = BUILTIN_DOCS[funcName];
      if (info) {
        const inner = info.sig.match(/\(([^)]*)\)/)?.[1];
        const params = inner ? splitParams(inner).map((p) => ({ label: p })) : [];
        return {
          value: {
            signatures: [
              { label: info.sig, parameters: params, documentation: info.doc },
            ],
            activeSignature: 0,
            activeParameter: Math.min(activeParam, Math.max(0, params.length - 1)),
          },
          dispose() {},
        };
      }

      return null;
    },
  });

  // ────────────────────────────────────────────────────────────────────
  //  12. Folding range provider
  // ────────────────────────────────────────────────────────────────────

  monaco.languages.registerFoldingRangeProvider(ODIN_LANG_ID, {
    provideFoldingRanges(model) {
      const lines = model.getLinesContent();
      const ranges: any[] = [];
      const stack: number[] = [];
      let blockComment: number | null = null;

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        for (let c = 0; c < line.length; c++) {
          const ch = line[c];
          if (ch === "{") stack.push(i);
          else if (ch === "}") {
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

        if (blockComment === null && line.includes("/*") && !line.includes("*/")) {
          blockComment = i;
        } else if (blockComment !== null && line.includes("*/")) {
          if (i > blockComment) {
            ranges.push({
              start: blockComment + 1,
              end: i + 1,
              kind: monaco.languages.FoldingRangeKind.Comment,
            });
          }
          blockComment = null;
        }

        if (line.trimStart().startsWith("//")) {
          let end = i + 1;
          while (end < lines.length && lines[end].trimStart().startsWith("//")) end++;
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
