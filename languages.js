/**
 * Languages shown in the demo (index.html) and the sample code loaded for each.
 *
 * To add a language:
 *   1. add an entry to `languages`
 *   2. add a sample to `samples` under the same key (the language id)
 *
 * Language entry:
 *   id     - the language id registered by the support module in ./dist
 *   name   - label shown in the dropdown
 *   module - the module file in ./dist. Only needed when it differs from `id`;
 *            by default ./dist/<id>.js is loaded. The Visual Basic support is
 *            the exception: it lives in ./dist/vb.js but registers the
 *            language id "vbnet".
 */

export const languages = [
  { id: "ada", name: "Ada" },
  { id: "asm", name: "Assembly (x86)" },
  { id: "astro", name: "Astro" },
  { id: "c", name: "C" },
  { id: "clio", name: "Clio" },
  { id: "clojurescript", name: "ClojureScript" },
  { id: "cobol", name: "COBOL" },
  { id: "commonlisp", name: "Common Lisp" },
  { id: "cpp", name: "C++" },
  { id: "crystal", name: "Crystal" },
  { id: "csharp", name: "C#" },
  { id: "d", name: "D" },
  { id: "dart", name: "Dart" },
  { id: "elixir", name: "Elixir" },
  { id: "elm", name: "Elm" },
  { id: "erlang", name: "Erlang" },
  { id: "flutter", name: "Flutter" },
  { id: "fortran", name: "Fortran" },
  { id: "fsharp", name: "F#" },
  { id: "go", name: "Go" },
  { id: "haskell", name: "Haskell" },
  { id: "haxe", name: "Haxe" },
  { id: "imba", name: "Imba" },
  { id: "io", name: "Io" },
  { id: "janet", name: "Janet" },
  { id: "java", name: "Java" },
  { id: "json5", name: "JSON5" },
  { id: "julia", name: "Julia" },
  { id: "kotlin", name: "Kotlin" },
  { id: "latex", name: "LaTeX" },
  { id: "lean", name: "Lean 4" },
  { id: "lua", name: "Lua" },
  { id: "minizinc", name: "MiniZinc" },
  { id: "nim", name: "Nim" },
  { id: "objc", name: "Objective-C" },
  { id: "objcpp", name: "Objective-C++" },
  { id: "ocaml", name: "OCaml" },
  { id: "odin", name: "Odin" },
  { id: "pascal", name: "Pascal" },
  { id: "php", name: "PHP" },
  { id: "prolog", name: "Prolog" },
  { id: "purescript", name: "PureScript" },
  { id: "python", name: "Python" },
  { id: "r", name: "R" },
  { id: "racket", name: "Racket" },
  { id: "razor", name: "Razor" },
  { id: "ripple", name: "Ripple" },
  { id: "ruby", name: "Ruby" },
  { id: "rune", name: "Rune" },
  { id: "rust", name: "Rust" },
  { id: "scala", name: "Scala" },
  { id: "scheme", name: "Scheme" },
  { id: "self", name: "Self" },
  { id: "smalltalk", name: "Smalltalk" },
  { id: "sql", name: "SQL" },
  { id: "svelte", name: "Svelte" },
  { id: "swift", name: "Swift" },
  { id: "typst", name: "Typst" },
  { id: "v", name: "V" },
  { id: "vbnet", name: "Visual Basic", module: "vb" },
  { id: "vue", name: "Vue" },
  { id: "wat", name: "WebAssembly (WAT)" },
  { id: "zig", name: "Zig" },
];

/** Sample source loaded for a language, keyed by language id. */
export const samples = {
  ada: `-- Ada demonstration: discriminated records, case, loops and attributes.
with Ada.Text_IO; use Ada.Text_IO;
with Ada.Integer_Text_IO; use Ada.Integer_Text_IO;
with Ada.Float_Text_IO; use Ada.Float_Text_IO;

procedure Hello_Ada is
   type Shape_Kind is (Circle, Rectangle);

   type Shape (Kind : Shape_Kind) is record
      case Kind is
         when Circle =>
            Radius : Float;
         when Rectangle =>
            Width, Height : Float;
      end case;
   end record;

   function Area (S : Shape) return Float is
   begin
      case S.Kind is
         when Circle =>
            return 3.14159 * S.Radius ** 2;
         when Rectangle =>
            return S.Width * S.Height;
      end case;
   end Area;

   Count  : constant Integer := 3;
   Shapes : array (1 .. Count) of Shape :=
     (1 => (Kind => Circle, Radius => 1.5),
      2 => (Kind => Rectangle, Width => 2.0, Height => 3.0),
      3 => (Kind => Rectangle, Width => 1.0, Height => 1.0));
begin
   Put_Line ("Ada shapes:");
   for I in Shapes'Range loop
      Put ("Area(");
      Put (I, Width => 1);
      Put (") = ");
      Put (Area (Shapes (I)), Fore => 1, Aft => 2, Exp => 0);
      New_Line;
   end loop;
end Hello_Ada;
`,

  asm: `; x86-64 assembly - NASM syntax.
; Demonstrates sections, data, a macro and a local label.

section .data
    msg     db "Hello, assembly!", 10    ; string with a trailing newline
    msglen  equ $ - msg                  ; constant: length of msg

section .bss
    buffer  resb 64                      ; scratch space

section .text
    global _start

; print str, len - write(2) wrapper
%macro print 2
    mov     rax, 1          ; sys_write
    mov     rdi, 1          ; fd = stdout
    mov     rsi, %1
    mov     rdx, %2
    syscall
%endmacro

_start:
    print   msg, msglen

    mov     rcx, 3          ; loop counter
.count:
    push    rcx
    mov     rdi, rcx
    call    print_digit
    pop     rcx
    loop    .count

    mov     rax, 60         ; sys_exit
    xor     rdi, rdi
    syscall

; Writes the low digit of rdi followed by a newline.
print_digit:
    add     rdi, '0'
    mov     [buffer], rdi
    mov     rax, 1          ; sys_write
    mov     rsi, buffer
    mov     rdx, 1
    syscall
    ret
`,

  astro: `---
const title = "Astro";
const items = ["Islands", "Zero JS", "Content-first"];
---

<html lang="en">
  <head>
    <title>{title}</title>
  </head>
  <body>
    <h1>Hello, {title}!</h1>
    <ul>
      {items.map((item) => <li>{item}</li>)}
    </ul>
  </body>
</html>
`,

  c: `#include <stdio.h>

int factorial(int n) {
  return n <= 1 ? 1 : n * factorial(n - 1);
}

int main(void) {
  for (int i = 0; i < 6; i++) {
    printf("%d! = %d\\n", i, factorial(i));
  }
  return 0;
}
`,

  clio: `import { log } from "clio"

fn add(a: Number, b: Number) -> a + b

fn factorial(n: Number) ->
  if (n <= 1)
    1
  else
    n * factorial(n - 1)

export fn main() ->
  log(add(factorial(5), 1))
`,

  clojurescript: `(ns demo.core
  (:require [clojure.string :as str]))

;; A simple record with a protocol implementation.
(defprotocol Shape
  (area [this]))

(defrecord Circle [radius]
  Shape
  (area [_] (* Math/PI radius radius)))

(defrecord Rectangle [width height]
  Shape
  (area [_] (* width height)))

(defn describe
  "Returns a human-readable description of a shape."
  [shape]
  (str "area = " (.toFixed (area shape) 2)))

(defn running-total
  "Sums the numbers lazily with reduce."
  [numbers]
  (reduce + 0 numbers))

(defn -main [& _args]
  (let [shapes [(->Circle 1.0)
                (->Rectangle 2.0 3.0)]
        names  (->> ["clojure" "script"]
                    (map str/upper-case)
                    (str/join " "))]
    (doseq [shape shapes]
      (println (describe shape)))
    (println names "total:" (running-total [1 2 3 4 5]))
    (println "last:" (last shapes))))

(defn ^:export main []
  (-main))
`,

  cobol: `       IDENTIFICATION DIVISION.
       PROGRAM-ID. HELLO-WORLD.

       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 WS-COUNT    PIC 9(2) VALUE 1.
       01 WS-MESSAGE  PIC X(30) VALUE "HELLO, COBOL!".

       PROCEDURE DIVISION.
       MAIN-PARA.
           PERFORM VARYING WS-COUNT FROM 1 BY 1
               UNTIL WS-COUNT > 3
               DISPLAY WS-MESSAGE " " WS-COUNT
           END-PERFORM
           STOP RUN.
`,

  commonlisp: `(defun factorial (n)
  (if (<= n 1)
      1
      (* n (factorial (1- n)))))

(defun greet (name)
  (format t "Hello, ~a!~%" name))

(dolist (n '(0 1 5 10))
  (format t "~d! = ~d~%" n (factorial n)))

(greet "Common Lisp")
`,

  cpp: `#include <iostream>
#include <vector>

template <typename T>
T sum(const std::vector<T>& values) {
  T total{};
  for (const auto& value : values) {
    total += value;
  }
  return total;
}

int main() {
  std::vector<int> numbers{1, 2, 3, 4, 5};
  std::cout << "Sum: " << sum(numbers) << '\\n';
  return 0;
}
`,

  crystal: `# A small Crystal demo: modules, enums, structs, classes and blocks.

module Greeter
  def greet(name : String) : String
    "Hello, \#{name}!"
  end
end

enum Color
  Red
  Green
  Blue
end

struct Point
  getter x : Int32
  getter y : Int32

  def initialize(@x : Int32, @y : Int32)
  end

  def +(other : Point) : Point
    Point.new(@x + other.x, @y + other.y)
  end

  def to_s(io : IO) : Nil
    io << "(" << @x << ", " << @y << ")"
  end
end

abstract class Shape
  include Greeter

  getter name : String
  property color : Color

  def initialize(@name : String, @color : Color = Color::Red)
  end

  abstract def area : Float64

  def describe : String
    "\#{greet(@name)} color=\#{@color} area=\#{area}"
  end
end

class Circle < Shape
  def initialize(radius : Float64)
    super("circle")
    @radius = radius
  end

  def area : Float64
    Math::PI * @radius ** 2
  end
end

points = [Point.new(1, 2), Point.new(3, 4)]
total = points.reduce(Point.new(0, 0)) { |acc, p| acc + p }
puts "Total: \#{total}"

shapes = [Circle.new(1.5), Circle.new(2.0)] of Shape
shapes.each do |shape|
  puts shape.describe
end

3.times { |i| puts "index \#{i}" }
`,

  csharp: `using System;
using System.Linq;

record Person(string Name, int Age);

class Program
{
    static void Main()
    {
        var people = new[]
        {
            new Person("Ada", 36),
            new Person("Alan", 41),
            new Person("Grace", 45),
        };

        foreach (var person in people.Where(p => p.Age > 38))
        {
            Console.WriteLine($"{person.Name} is {person.Age}");
        }
    }
}
`,

  d: `import std.stdio;
import std.algorithm : filter, map, reduce;
import std.math : sqrt;

struct Point
{
    double x, y;

    Point opBinary(string op)(Point rhs) if (op == "+")
    {
        return Point(x + rhs.x, y + rhs.y);
    }

    double norm() const
    {
        return sqrt(x * x + y * y);
    }
}

void main()
{
    auto points = [Point(1, 2), Point(3, 4), Point(-1, 5)];

    auto total = points
        .filter!(p => p.x > 0)
        .map!(p => p.norm)
        .reduce!((a, b) => a + b);

    writeln("Total norm: ", total);

    foreach (i, p; points)
        writefln("point[%d] = (%s, %s)", i, p.x, p.y);
}
`,

  dart: `import 'dart:async';

class Counter {
  int value = 0;
  void increment() => value++;
}

Future<void> main() async {
  final counter = Counter();
  for (var i = 0; i < 3; i++) {
    await Future.delayed(const Duration(milliseconds: 100));
    counter.increment();
  }
  print('Counted to \${counter.value}');
}
`,

  elixir: `defmodule Greeter do
  @moduledoc "Greets people."

  def greet(name), do: "Hello, #{name}!"

  def sum(list), do: Enum.reduce(list, 0, &+/2)
end

IO.puts(Greeter.greet("Elixir"))
IO.puts(Greeter.sum([1, 2, 3, 4, 5]))
`,

  elm: `module Main exposing (main)

import Browser
import Html exposing (Html, button, div, text)
import Html.Events exposing (onClick)

type Msg
    = Increment
    | Decrement

update : Msg -> Int -> Int
update msg model =
    case msg of
        Increment ->
            model + 1

        Decrement ->
            model - 1

view : Int -> Html Msg
view model =
    div []
        [ button [ onClick Decrement ] [ text "-" ]
        , text (String.fromInt model)
        , button [ onClick Increment ] [ text "+" ]
        ]

main =
    Browser.sandbox { init = 0, update = update, view = view }
`,

  erlang: `-module(demo).
-export([factorial/1, main/0]).

factorial(0) -> 1;
factorial(N) when N > 0 -> N * factorial(N - 1).

main() ->
    lists:foreach(
        fun(N) -> io:format("~p! = ~p~n", [N, factorial(N)]) end,
        lists:seq(1, 5)
    ).
`,

  flutter: `import 'package:flutter/material.dart';

void main() {
  runApp(const CounterApp());
}

class CounterApp extends StatelessWidget {
  const CounterApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Counter',
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: Colors.blue),
        useMaterial3: true,
      ),
      home: const CounterPage(),
    );
  }
}

class CounterPage extends StatefulWidget {
  const CounterPage({super.key});

  @override
  State<CounterPage> createState() => _CounterPageState();
}

class _CounterPageState extends State<CounterPage> {
  int _count = 0;

  void _increment() {
    setState(() {
      _count++;
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Flutter Counter'),
      ),
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Text('You have pushed the button this many times:'),
            Text(
              '\$_count',
              style: Theme.of(context).textTheme.headlineMedium,
            ),
          ],
        ),
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: _increment,
        tooltip: 'Increment',
        child: const Icon(Icons.add),
      ),
    );
  }
}
`,

  fortran: `module geometry
  implicit none
  private
  public :: point, circle, distance, area

  real, parameter :: pi = 3.141592653589793

  type :: point
    real :: x = 0.0
    real :: y = 0.0
  contains
    procedure :: distance => point_distance
  end type point

  type :: circle
    type(point) :: center
    real :: radius = 0.0
  end type circle

contains

  real function point_distance(self, other) result(d)
    class(point), intent(in) :: self, other
    d = sqrt((self%x - other%x)**2 + (self%y - other%y)**2)
  end function point_distance

  real function area(self) result(a)
    class(circle), intent(in) :: self
    a = pi * self%radius**2
  end function area

end module geometry

program main
  use geometry
  implicit none

  type(point) :: a, b
  type(circle) :: c
  real :: values(5)
  integer :: i

  a = point(0.0, 0.0)
  b = point(3.0, 4.0)
  c%center = b
  c%radius = 2.5

  do i = 1, size(values)
    values(i) = real(i)**2
  end do

  write (*, '(A, F6.3)') "distance = ", a%distance(b)
  print *, "area = ", area(c)
  print *, "sum = ", sum(values)
end program main
`,

  fsharp: `module Demo

let rec factorial n =
    if n <= 1 then 1 else n * factorial (n - 1)

let numbers = [ 1 .. 5 ]

numbers
|> List.iter (fun n -> printfn "%d! = %d" n (factorial n))

type Shape =
    | Circle of radius: float
    | Rectangle of width: float * height: float

let area shape =
    match shape with
    | Circle radius -> System.Math.PI * radius ** 2.0
    | Rectangle (w, h) -> w * h
`,

  go: `package main

import (
	"fmt"
	"strings"
)

func reverse(s string) string {
	runes := []rune(s)
	for i, j := 0, len(runes)-1; i < j; i, j = i+1, j-1 {
		runes[i], runes[j] = runes[j], runes[i]
	}
	return string(runes)
}

func main() {
	words := []string{"go", "is", "fun"}
	fmt.Println(strings.Join(words, " "))
	fmt.Println(reverse("monaco"))
}
`,

  haskell: `module Main where

import Data.List (sortBy)
import Data.Ord (comparing)

data Shape
  = Circle Double
  | Rectangle Double Double
  deriving (Show)

area :: Shape -> Double
area (Circle r) = pi * r * r
area (Rectangle w h) = w * h

main :: IO ()
main = do
  let shapes = [Circle 1.0, Rectangle 2.0 3.0]
  mapM_ (print . area) shapes
  print (sortBy (comparing area) shapes)
`,

  haxe: `class Main {
  static function main() {
    var numbers = [1, 2, 3, 4, 5];
    var total = numbers.fold((n, acc) -> n + acc, 0);
    trace('Total: $total');

    var person = new Person("Ada", 36);
    trace(person.greet());
  }
}

class Person {
  public var name:String;
  public var age:Int;

  public function new(name:String, age:Int) {
    this.name = name;
    this.age = age;
  }

  public function greet():String {
    return 'Hello, $name ($age)';
  }
}
`,

  imba: `tag App
	def setup
		@count = 0

	def render
		<self>
			<h1> "Hello, Imba!"
			if @count > 0
				<p> "Clicked {@count} times"
			<button @click=@count++> "+1"

imba.mount <App>
`,

  io: `// Io: prototypes, messages and closures.

Shape := Object clone do(
    name := "shape"

    area := method(
        Exception raise("area is not implemented")
    )

    describe := method(
        "#{name} has area #{area}" interpolate
    )
)

Rectangle := Shape clone do(
    width := 0
    height := 0

    withSize := method(w, h,
        self clone do(
            width = w
            height = h
        )
    )

    area := method(width * height)
)

Square := Rectangle clone do(
    side := 0

    withSide := method(s,
        self clone do(
            side = s
            width = s
            height = s
        )
    )
)

shapes := list(
    Rectangle withSize(3, 4),
    Square withSide(5),
    Rectangle withSize(2, 7)
)

total := shapes map(shape, shape area) reduce(+)
writeln("total area: ", total)

shapes foreach(shape, writeln(shape describe))

names := list("ada", "alan", "grace")
uppercase := names map(name, name asUppercase)
writeln(uppercase join(", "))

for(i, 1, 3, writeln("count: ", i))

counter := 0
while(counter < 3,
    counter = counter + 1
    writeln("tick ", counter)
)

squares := list(1, 2, 3, 4, 5) map(n, n * n)
writeln("squares: ", squares join(" "))
`,

  janet: `# Janet: closures, destructuring and the core library.

(defn make-counter
  "Return a closure that increments its own state."
  [start]
  (var n start)
  (fn [] (++ n) n))

(def counter (make-counter 0))

(each i (range 5)
  (printf "count %d -> %d" i (counter)))

(defn factorial
  [n]
  (if (< n 2)
    1
    (* n (factorial (- n 1)))))

(defn describe
  [x]
  (cond
    (nil? x) "nothing"
    (number? x) (string "number " x)
    (string? x) (string "string " x)
    (string "a " (type x))))

(def shapes
  [{:kind :circle :radius 1.5}
   {:kind :rect :width 2 :height 3}])

(defn area
  [{:kind kind :radius r :width w :height h}]
  (case kind
    :circle (* math/pi r r)
    :rect (* w h)
    0))

(each shape shapes
  (print (describe shape) "->" (area shape)))

(print "5! =" (factorial 5))

(let [names @["ada" "alan" "grace"]]
  (array/push names "edsger")
  (print (string/join (map string/ascii-upper names) ", ")))

# Short function syntax and threading.
(def total (->> (range 10) (map |(* $ $)) (reduce + 0)))
(print "sum of squares:" total)

(defn main
  [& args]
  (print "args:" (length args)))
`,

  java: `import java.util.List;
import java.util.stream.Collectors;

public class Demo {
    record Person(String name, int age) {}

    public static void main(String[] args) {
        var people = List.of(
            new Person("Ada", 36),
            new Person("Alan", 41),
            new Person("Grace", 45)
        );

        var names = people.stream()
            .filter(p -> p.age() > 38)
            .map(Person::name)
            .collect(Collectors.joining(", "));

        System.out.println(names);
    }
}
`,

  json5: `// JSON5 supports comments, unquoted keys and trailing commas
{
  name: 'monaco-languages',
  version: '0.3.6',
  keywords: [
    'monaco',
    'syntax-highlighting',
  ],
  metadata: {
    license: 'MIT',
    stars: 1_000,
  },
}
`,

  julia: `module Demo

struct Point
    x::Float64
    y::Float64
end

Base.:+(a::Point, b::Point) = Point(a.x + b.x, a.y + b.y)

function main()
    points = [Point(1.0, 2.0), Point(3.0, 4.0)]
    total = reduce(+, points)
    println("Sum: ", total)
    println("Distance: ", hypot(total.x, total.y))
end

end # module
`,

  kotlin: `data class Person(val name: String, val age: Int)

fun main() {
    val people = listOf(
        Person("Ada", 36),
        Person("Alan", 41),
        Person("Grace", 45),
    )

    people
        .filter { it.age > 38 }
        .sortedBy(Person::name)
        .forEach { println("\${it.name} is \${it.age}") }
}
`,

  latex: `\\documentclass[11pt,a4paper]{article}

\\usepackage{amsmath}
\\usepackage{amssymb}
\\usepackage{graphicx}
\\usepackage{hyperref}
\\usepackage{xcolor}

\\newcommand{\\R}{\\mathbb{R}}
\\newcommand{\\norm}[1]{\\left\\lVert #1 \\right\\rVert}

% A short tour of LaTeX: sections, cross-references, lists,
% figures, tables and display math. Press Ctrl+Space to complete.
\\title{A Short LaTeX Tour}
\\author{Monaco Languages}
\\date{\\today}

\\begin{document}
\\maketitle
\\tableofcontents

\\section{Introduction}
\\label{sec:intro}

LaTeX is a typesetting system for technical documents. This paragraph
contains \\textbf{bold}, \\textit{italic}, \\emph{emphasised} and
\\texttt{monospaced} text, a footnote\\footnote{Like this one.} and a
hyperlink such as \\href{https://www.latex-project.org}{latex-project.org}.

\\subsection{Lists}
\\label{sec:lists}

\\begin{itemize}
  \\item Inline math: $a^2 + b^2 = c^2$.
  \\item Display math:
    \\[
      \\int_{0}^{1} x^2 \\, dx = \\frac{1}{3}.
    \\]
  \\item A citation \\cite{knuth1984} and a reference to
    Section~\\ref{sec:math}.
\\end{itemize}

\\subsection{Code}
\\label{sec:code}

\\begin{verbatim}
\\command{not typeset} % this is literal text
\\end{verbatim}

\\section{Mathematics}
\\label{sec:math}

The real vector space $\\R^n$ with the norm $\\norm{x} = \\sqrt{\\sum_{i=1}^{n} x_i^2}$.

\\begin{equation}
  e^{i\\pi} + 1 = 0
  \\label{eq:euler}
\\end{equation}

Equation~\\eqref{eq:euler} is Euler's identity. The quadratic formula is
$$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}.$$

\\begin{align}
  (a + b)^2 &= a^2 + 2ab + b^2 \\\\
  (a - b)^2 &= a^2 - 2ab + b^2
\\end{align}

\\section{Tables and figures}
\\label{sec:tables}

\\begin{table}[h]
  \\centering
  \\begin{tabular}{lcr}
    \\hline
    Name  & Value & Unit \\\\
    \\hline
    Speed & 9.81  & m/s  \\\\
    Mass  & 1.00  & kg   \\\\
    \\hline
  \\end{tabular}
  \\caption{A small table.}
  \\label{tab:values}
\\end{table}

See Table~\\ref{tab:values} and Figure~\\ref{fig:example}.

\\begin{figure}[h]
  \\centering
  \\includegraphics[width=0.5\\textwidth]{example-image}
  \\caption{An example figure.}
  \\label{fig:example}
\\end{figure}

\\begin{thebibliography}{9}
  \\bibitem{knuth1984}
  Donald E. Knuth. \\emph{The \\TeX book}. Addison-Wesley, 1984.
\\end{thebibliography}

\\end{document}
`,

  lean: `import Mathlib.Tactic

def factorial : Nat → Nat
  | 0 => 1
  | n + 1 => (n + 1) * factorial n

theorem factorial_pos (n : Nat) : 0 < factorial n := by
  induction n with
  | zero => decide
  | succ k ih => exact Nat.mul_pos (Nat.succ_pos k) ih

#eval factorial 5
`,

  lua: `local function fibonacci(n)
  if n < 2 then
    return n
  end
  return fibonacci(n - 1) + fibonacci(n - 2)
end

local values = {}
for i = 1, 10 do
  table.insert(values, fibonacci(i))
end

print(table.concat(values, ", "))
`,

  minizinc: `include "alldifferent.mzn";

int: n = 8;

array[1..n] of var 1..n: queens;

constraint alldifferent(queens);
constraint alldifferent([queens[i] + i | i in 1..n]);
constraint alldifferent([queens[i] - i | i in 1..n]);

solve satisfy;

output [ show(queens) ];
`,

  nim: `import std/[sequtils, strutils]

type Person = object
  name: string
  age: int

proc greet(p: Person): string =
  &"Hello, {p.name} ({p.age})"

let numbers = (1..5).toSeq
echo numbers.mapIt(it * it).join(", ")

let ada = Person(name: "Ada", age: 36)
echo ada.greet()
`,

  objc: `#import <Foundation/Foundation.h>

@interface Greeter : NSObject
- (NSString *)greet:(NSString *)name;
@end

@implementation Greeter
- (NSString *)greet:(NSString *)name {
    return [NSString stringWithFormat:@"Hello, %@!", name];
}
@end

int main(int argc, const char *argv[]) {
    @autoreleasepool {
        Greeter *greeter = [[Greeter alloc] init];
        NSLog(@"%@", [greeter greet:@"Objective-C"]);
    }
    return 0;
}
`,

  objcpp: `#import <Foundation/Foundation.h>
#include <string>
#include <vector>

std::vector<std::string> names = {"Ada", "Alan", "Grace"};

int main() {
    @autoreleasepool {
        for (const auto &name : names) {
            NSString *greeting =
                [NSString stringWithFormat:@"Hello, %s!", name.c_str()];
            NSLog(@"%@", greeting);
        }
    }
    return 0;
}
`,

  ocaml: `type shape =
  | Circle of float
  | Rectangle of float * float

let area = function
  | Circle r -> Float.pi *. r *. r
  | Rectangle (w, h) -> w *. h

let describe shape =
  match shape with
  | Circle _ -> "a circle"
  | Rectangle _ -> "a rectangle"

let () =
  let shapes = [ Circle 1.0; Rectangle 2.0 3.0 ] in
  shapes
  |> List.map (fun s -> Printf.sprintf "%s: %.2f" (describe s) (area s))
  |> List.iter print_endline
`,

  odin: `package main

import "core:fmt"
import "core:strings"

Vector2 :: struct {
	x, y: f32,
}

Circle :: struct {
	radius: f32,
}

Rectangle :: struct {
	width, height: f32,
}

Shape :: union {
	Circle,
	Rectangle,
}

Color :: enum {
	Red,
	Green,
	Blue,
}

Flags :: bit_set[Color]

Direction :: enum {North, East, South, West}

area :: proc(shape: Shape) -> f32 {
	switch s in shape {
	case Circle:
		return 3.14159 * s.radius * s.radius
	case Rectangle:
		return s.width * s.height
	}
	return 0
}

add :: proc(a, b: int) -> int {
	return a + b
}

main :: proc() {
	shapes := []Shape{
		Circle{radius = 1.5},
		Rectangle{width = 3, height = 4},
	}

	for shape in shapes {
		fmt.printf("area = %.2f\\n", area(shape))
	}

	v := Vector2{1, 2}
	total := add(int(v.x), int(v.y))
	fmt.println("total =", total)

	names := []string{"odin", "monaco", "editor"}
	joined := strings.join(names, ", ")
	fmt.println(strings.to_upper(joined))

	flags: Flags
	flags += {.Red, .Blue}
	fmt.println(.Red in flags)

	for dir in Direction {
		fmt.println(dir)
	}
}
`,

  pascal: `program Demo;

type
  TPoint = record
    X, Y: Integer;
  end;

function AddPoints(A, B: TPoint): TPoint;
begin
  Result.X := A.X + B.X;
  Result.Y := A.Y + B.Y;
end;

var
  P, Q, R: TPoint;
begin
  P.X := 1; P.Y := 2;
  Q.X := 3; Q.Y := 4;
  R := AddPoints(P, Q);
  WriteLn('Sum: (', R.X, ', ', R.Y, ')');
end.
`,

  php: `<?php

declare(strict_types=1);

enum Status: string
{
    case Active = 'active';
    case Inactive = 'inactive';
}

final class User
{
    public function __construct(
        public readonly string $name,
        public Status $status = Status::Active,
    ) {}
}

$users = [
    new User('Ada'),
    new User('Alan', Status::Inactive),
];

foreach ($users as $user) {
    printf("%s is %s\\n", $user->name, $user->status->value);
}
`,

  prolog: `parent(alice, bob).
parent(bob, carol).
parent(carol, dave).

ancestor(X, Y) :- parent(X, Y).
ancestor(X, Y) :- parent(X, Z), ancestor(Z, Y).

sibling(X, Y) :-
    parent(P, X),
    parent(P, Y),
    X \\= Y.

% ?- ancestor(alice, dave).
% true.
`,

  purescript: `module Main where

import Prelude

import Data.Array (filter, range)
import Data.Foldable (sum)
import Effect (Effect)
import Effect.Console (log)

newtype Widget = Widget Int

derive newtype instance eqWidget :: Eq Widget
derive newtype instance ordWidget :: Ord Widget
derive newtype instance showWidget :: Show Widget

data Shape
  = Circle Number
  | Rectangle Number Number

area :: Shape -> Number
area (Circle r) = pi * r * r
area (Rectangle w h) = w * h

main :: Effect Unit
main = do
  let shapes = [Circle 1.0, Rectangle 2.0 3.0]
  log $ show $ map area shapes
  log $ show $ sum (filter (_ > 2.0) (map area shapes))
  log $ show $ map Widget (range 1 5)
`,

  python: `from dataclasses import dataclass
from typing import Iterable


@dataclass
class Point:
    x: float
    y: float

    def __add__(self, other: "Point") -> "Point":
        return Point(self.x + other.x, self.y + other.y)


def total(points: Iterable[Point]) -> Point:
    result = Point(0.0, 0.0)
    for point in points:
        result += point
    return result


if __name__ == "__main__":
    print(total([Point(1, 2), Point(3, 4)]))
`,

  r: `fibonacci <- function(n) {
  if (n < 2) return(n)
  a <- 0
  b <- 1
  for (i in seq_len(n - 1)) {
    tmp <- a + b
    a <- b
    b <- tmp
  }
  b
}

values <- vapply(0:10, fibonacci, numeric(1))
cat("Fibonacci:", values, "\\n")
cat("Mean:", mean(values), "\\n")
`,

  racket: `#lang racket

;; A small Racket demo: structs, higher-order functions and iteration.

(struct point (x y) #:transparent)

(define (distance a b)
  (define dx (- (point-x a) (point-x b)))
  (define dy (- (point-y a) (point-y b)))
  (sqrt (+ (* dx dx) (* dy dy))))

(define (factorial n)
  (if (< n 2)
      1
      (* n (factorial (sub1 n)))))

(define (describe v)
  (cond
    [(number? v) (format "number ~a" v)]
    [(string? v) (format "string ~s" v)]
    [(point? v) (format "point ~a" (list (point-x v) (point-y v)))]
    [else (format "other: ~a" v)]))

(define points
  (for/list ([i (in-range 5)])
    (point i (* i i))))

(for ([p points])
  (displayln (describe p)))

(printf "distance: ~a\\n" (distance (first points) (last points)))
(printf "5! = ~a\\n" (factorial 5))

(define names '("ada" "alan" "grace"))
(displayln (string-join (map string-upcase names) ", "))

(let loop ([i 0] [acc '()])
  (if (= i 5)
      (displayln (reverse acc))
      (loop (add1 i) (cons i acc))))

(define (main . args)
  (displayln (format "args: ~a" (length args))))

(module+ main
  (main 1 2 3))
`,

  razor: `@page "/people"
@model PeopleViewModel
@using System.Linq
@inject IPeopleService People

@{
    ViewData["Title"] = "People";
    var heading = $"People ({Model.People.Count})";
}

<h1>@heading</h1>

@* Render only the adults. *@
@if (Model.People.Any())
{
    <ul class="people">
        @foreach (var person in Model.People.Where(p => p.Age > 38))
        {
            <li>
                <strong>@person.Name</strong>
                <span>@person.Age</span>
                @if (person.Age >= 45)
                {
                    <em>(senior)</em>
                }
            </li>
        }
    </ul>
}
else
{
    <p>No people found.</p>
}

@section Scripts {
    <script>
        console.log("Loaded @Model.People.Count people");
    </script>
}

@functions {
    string FormatName(Person person)
    {
        return person.Name.ToUpper();
    }

    int TotalAge()
    {
        var total = 0;
        foreach (var person in Model.People)
        {
            total += person.Age;
        }
        return total;
    }
}
`,

  ripple: `import { track } from "ripple";

export component Counter() {
  let count = track(0);
  let double = track(() => @count * 2);

  <div class="container">
    <h2>{"Counter"}</h2>
    <p>{\`Count: \${@count}\`}</p>
    <p>{\`Double: \${@double}\`}</p>

    <button onClick={() => @count--}>{"-"}</button>
    <button onClick={() => @count++}>{"+"}</button>
  </div>
}
`,

  ruby: `class Greeter
  def initialize(name)
    @name = name
  end

  def greet
    "Hello, #{@name}!"
  end
end

greeter = Greeter.new("Ruby")
puts greeter.greet

%w[one two three].each_with_index do |word, index|
  puts "#{index + 1}: #{word.capitalize}"
end
`,

  rune: `struct Counter {
    value,
}

impl Counter {
    fn new() {
        Counter { value: 0 }
    }

    fn increment(self) {
        self.value += 1;
    }

    fn get(self) {
        self.value
    }
}

pub fn main() {
    let counter = Counter::new();
    counter.increment();
    counter.increment();
    println!("Count: {}", counter.get());
}
`,

  rust: `use std::collections::HashMap;

#[derive(Debug)]
struct Stats {
    counts: HashMap<String, usize>,
}

impl Stats {
    fn new() -> Self {
        Stats {
            counts: HashMap::new(),
        }
    }

    fn add(&mut self, word: &str) {
        *self.counts.entry(word.to_string()).or_insert(0) += 1;
    }
}

fn main() {
    let mut stats = Stats::new();
    for word in "the quick brown fox jumps over the lazy dog".split_whitespace() {
        stats.add(word);
    }
    println!("{:#?}", stats);
}
`,

  scala: `case class Person(name: String, age: Int)

object Demo:
  def factorial(n: BigInt): BigInt =
    if n <= 1 then 1 else n * factorial(n - 1)

  def main(args: Array[String]): Unit =
    val people = List(Person("Ada", 36), Person("Alan", 41))
    people.filter(_.age > 38).foreach(person => println(person.name))
    println(factorial(10))
`,

  scheme: `(define (factorial n)
  (if (<= n 1)
      1
      (* n (factorial (- n 1)))))

(define (map-square lst)
  (map (lambda (x) (* x x)) lst))

(define (main)
  (display "5! = ")
  (display (factorial 5))
  (newline)
  (display (map-square '(1 2 3 4)))
  (newline))

(main)
`,

  self: `"Self demonstration: prototypes, slots, methods, blocks and messages."

_AddSlots: (|
    "A two-dimensional point."
    point = (|
        parent* = traits clonable.
        x <- 0.
        y <- 0.
        x: aX Y: aY = ( x: aX. y: aY. self ).
        printString = ( '(', x printString, ', ', y printString, ')' ).
    |).

    "The root of a small shape hierarchy."
    shape = (|
        name = 'shape'.
        area = ( 0 ).
        describe = ( name, ' with area ', area printString ).
    |).

    circle = (|
        parent* = shape.
        name = 'circle'.
        radius <- 1.
        area = ( 3.141592653589793 * radius * radius ).
    |).

    rectangle = (|
        parent* = shape.
        name = 'rectangle'.
        width <- 0.
        height <- 0.
        area = ( width * height ).
    |).
|).

"Create and describe a point."
p: point copy.
p x: 3 Y: 4.
('point = ', p printString) printLine.

"Create a circle and a rectangle."
c: circle copy.
c radius: 2.
c describe printLine.

r: rectangle copy.
r width: 3 Height: 4.
r describe printLine.

"Sum the squares of 1 through 5 using a block."
total: 0.
1 to: 5 Do: [| :i | total: total + (i * i)].
('sum of squares = ', total printString) printLine.

"Numbers in another base and a conditional."
mask: 16rFF.
(mask > 200) ifTrue: ['large'] False: ['small'].
('mask = ', mask printString) printLine.
`,

  smalltalk: `"Smalltalk demonstration: messages, blocks, collections and exceptions."

Object subclass: #Shape
	instanceVariableNames: 'name'
	classVariableNames: ''
	package: 'Demo'.

Shape >> initialize: aName
	"Set the shape's name."
	name := aName.
	^ self

Shape >> name
	^ name

Shape >> area
	"Subclasses answer their own area."
	^ self subclassResponsibility

Shape >> describe
	^ name , ' with area ' , area printString

Shape subclass: #Circle
	instanceVariableNames: 'radius'
	classVariableNames: ''
	package: 'Demo'.

Circle >> initialize: aRadius
	name := 'circle'.
	radius := aRadius.
	^ self

Circle >> area
	^ Float pi * radius squared

Shape subclass: #Rectangle
	instanceVariableNames: 'width height'
	classVariableNames: ''
	package: 'Demo'.

Rectangle >> initialize: aWidth height: aHeight
	name := 'rectangle'.
	width := aWidth.
	height := aHeight.
	^ self

Rectangle >> area
	^ width * height

| shapes total |
shapes := OrderedCollection new.
shapes add: (Circle new: 1.5).
3 timesRepeat: [ shapes add: (Rectangle new: 2 height: 3) ].

total := shapes
	inject: 0
	into: [ :sum :shape |
		Transcript showln: shape describe.
		sum + shape area ].

Transcript showln: 'total area = ' , total printString.

#( 1 2 3 4 5 ) do: [ :each |
	(each even)
		ifTrue: [ Transcript showln: each printString , ' is even' ]
		ifFalse: [ Transcript showln: each printString , ' is odd' ] ].

[ 1 / 0 ]
	on: ZeroDivide
	do: [ :error | Transcript showln: 'caught: ' , error messageText ].
`,

  sql: `WITH monthly_sales AS (
  SELECT
    DATE_TRUNC('month', sold_at) AS month,
    SUM(amount) AS total
  FROM sales
  WHERE sold_at >= '2024-01-01'
  GROUP BY 1
)
SELECT
  month,
  total,
  ROUND(total / SUM(total) OVER () * 100, 2) AS percent
FROM monthly_sales
ORDER BY month;
`,

  svelte: `<script>
  let title = "Svelte";
  let counter = 0;
  function increment() {
    counter += 1;
  }
</script>

<style>
  .container {
    text-align: center;
    font: 1em sans-serif;
  }
</style>

<div class="container">
  <h1>Hello, {title}!</h1>
  <p>You clicked {counter} times.</p>
  <button on:click={increment}>Click me</button>
</div>
`,

  swift: `import Foundation

struct Point: Equatable {
    var x: Double
    var y: Double

    static func + (lhs: Point, rhs: Point) -> Point {
        Point(x: lhs.x + rhs.x, y: lhs.y + rhs.y)
    }
}

enum Shape {
    case circle(radius: Double)
    case rectangle(width: Double, height: Double)

    var area: Double {
        switch self {
        case .circle(let radius):
            return .pi * radius * radius
        case .rectangle(let width, let height):
            return width * height
        }
    }
}

let shapes: [Shape] = [.circle(radius: 2), .rectangle(width: 3, height: 4)]
shapes.forEach { print($0.area) }
`,

  typst: `#set page(paper: "a4", margin: (x: 2cm, y: 2.5cm))
#set text(font: "Linux Libertine", size: 11pt)
#set heading(numbering: "1.")

= Typst demo

Typst is a *markup-based* typesetting system with _scripting_ built in.
Inline math like $x^2 + y^2 = z^2$ sits next to code such as #(1 + 2).

== Features

- Headings, *strong*, _emphasis_ and \`raw text\`
- Numbered lists and term lists
+ First item
+ Second item

/ Typst: a markup language
/ Rust: the implementation language

== Math

$ sum_(i=1)^n i = (n (n + 1)) / 2 $

$ f(x) = cases(
  1 & "if" x > 0,
  0 & "otherwise",
) $

== Code

#let greet(name) = [Hello, #name!]

#let shapes = (
  (kind: "circle", radius: 2.0),
  (kind: "rect", width: 3.0, height: 4.0),
)

#for shape in shapes [
  #if shape.kind == "circle" [
    Circle with area #calc.round(math.pi * shape.radius * shape.radius, digits: 2)
  ] else [
    Rectangle with area #(shape.width * shape.height)
  ]
]

#figure(
  rect(width: 100%, height: 40pt, fill: luma(235))[A placeholder],
  caption: [An example figure.],
) <fig-demo>

As shown in @fig-demo, Typst handles figures natively.

#show heading: it => [
  #set text(size: 1.3em, weight: "bold")
  #it.body
]

\`\`\`rust
fn main() {
    println!("Hello from raw block");
}
\`\`\`
`,

  v: `import math
import os

struct Point {
mut:
	x f64
	y f64
}

fn (p Point) norm() f64 {
	return math.sqrt(p.x * p.x + p.y * p.y)
}

fn (p Point) str() string {
	return '(\${p.x}, \${p.y})'
}

fn main() {
	points := [Point{1, 2}, Point{3, 4}, Point{-1, 5}]

	total := points
		.filter(it.x > 0)
		.map(it.norm())
		.reduce(f64(0), fn (acc f64, p f64) f64 {
			return acc + p
		})

	println('Total norm: \${total:.2f}')

	for i, p in points {
		println('point[\${i}] = \${p}')
	}

	println('args: \${os.args}')
}
`,

  vbnet: `Imports System
Imports System.Collections.Generic
Imports System.Linq

Module Program
    Class Person
        Public Property Name As String
        Public Property Age As Integer
    End Class

    Sub Main()
        Dim people As New List(Of Person) From {
            New Person With {.Name = "Ada", .Age = 36},
            New Person With {.Name = "Alan", .Age = 41}
        }

        For Each person In people.Where(Function(p) p.Age > 38)
            Console.WriteLine($"{person.Name} is {person.Age}")
        Next
    End Sub
End Module
`,

  vue: `<script setup lang="ts">
import { ref, computed } from "vue";

const count = ref(0);
const doubled = computed(() => count.value * 2);

function increment() {
  count.value++;
}
</script>

<template>
  <div class="counter">
    <p>Count: {{ count }}</p>
    <p>Doubled: {{ doubled }}</p>
    <button @click="increment">Increment</button>
  </div>
</template>

<style scoped>
.counter {
  padding: 1rem;
}
</style>
`,

  wat: `(module
  (func $fib (export "fib") (param $n i32) (result i32)
    (if (result i32)
      (i32.lt_s (local.get $n) (i32.const 2))
      (then (local.get $n))
      (else
        (i32.add
          (call $fib (i32.sub (local.get $n) (i32.const 1)))
          (call $fib (i32.sub (local.get $n) (i32.const 2)))
        )
      )
    )
  )

  (func (export "main") (result i32)
    (call $fib (i32.const 10))
  )
)
`,

  zig: `const std = @import("std");

const Point = struct {
    x: f64,
    y: f64,

    pub fn add(self: Point, other: Point) Point {
        return .{ .x = self.x + other.x, .y = self.y + other.y };
    }
};

pub fn main() !void {
    const stdout = std.io.getStdOut().writer();
    const a = Point{ .x = 1.0, .y = 2.0 };
    const b = Point{ .x = 3.0, .y = 4.0 };
    const c = a.add(b);
    try stdout.print("Sum: ({d}, {d})\\n", .{ c.x, c.y });
}
`,
};
