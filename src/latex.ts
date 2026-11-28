import type * as Monaco from "monaco-editor";

export default (monaco: typeof Monaco) => {
  const LANG_ID = "latex";

  monaco.languages.register({
    id: LANG_ID,
    extensions: [".tex", ".latex", ".ltx", ".sty", ".cls"],
    aliases: ["LaTeX", "Latex", "latex", "tex"],
    mimetypes: ["text/x-latex", "application/x-latex", "text/x-tex"],
  });

  // ────────────────────────────────────────────────────────────────────
  //  TOKENIZER
  // ────────────────────────────────────────────────────────────────────
  const mathBody: any[] = [
    [/%{1,2}.*$/, "comment"],
    [/\\[a-zA-Z@]+/, "keyword"],
    [/\\[^a-zA-Z@]/, "keyword"],
    [/\d+(?:\.\d+)?/, "number"],
    [/[a-zA-Z]/, "variable"],
    [/[+\-*\/=<>!^_&|~:']+/, "operator"],
    [/[{}]/, "delimiter.curly"],
    [/[\[\]]/, "delimiter.square"],
    [/[()]/, "delimiter.parenthesis"],
    [/[,;]/, "delimiter"],
    [/\s+/, "white"],
    [/./, ""],
  ];

  monaco.languages.setMonarchTokensProvider(LANG_ID, {
    defaultToken: "",
    unicode: true,

    tokenizer: {
      root: [
        [/%{1,2}.*$/, "comment"],

        // Verbatim-like environments must not tokenize their content.
        [
          /(\\)(begin)(\s*)(\{)(verbatim\*?|Verbatim|lstlisting|minted|alltt|comment|filecontents\*?)(\})/,
          [
            "delimiter",
            "keyword",
            "white",
            "delimiter",
            "type",
            { token: "delimiter", next: "@verbatim" },
          ],
        ],
        [
          /(\\)(begin|end)(\s*)(\{)([^}]*)(\})/,
          ["delimiter", "keyword", "white", "delimiter", "type", "delimiter"],
        ],

        // Cross-reference keys and citations are highlighted as values.
        [
          /(\\)((?:label|ref|eqref|pageref|autoref|cref|Cref|nameref|vref))(\*?)(\s*)(\{)([^}]*)(\})/,
          ["delimiter", "keyword", "keyword", "white", "delimiter", "variable", "delimiter"],
        ],
        [
          /(\\)((?:cite|citep|citet|Cite|parencite|textcite|autocite|nocite))(\*?)(\s*)(\[[^\]]*\])(\s*)(\{)([^}]*)(\})/,
          ["delimiter", "keyword", "keyword", "white", "attribute.value", "white", "delimiter", "string", "delimiter"],
        ],
        [
          /(\\)((?:cite|citep|citet|Cite|parencite|textcite|autocite|nocite))(\*?)(\s*)(\{)([^}]*)(\})/,
          ["delimiter", "keyword", "keyword", "white", "delimiter", "string", "delimiter"],
        ],

        // Sectioning commands highlight their title.
        [
          /(\\)(part|chapter|section|subsection|subsubsection|paragraph|subparagraph)(\*?)(\s*)(\{)([^}]*)(\})/,
          ["delimiter", "keyword", "keyword", "white", "delimiter", "type", "delimiter"],
        ],

        // Math delimiters.
        [/\$\$/, "keyword", "@mathDisplayDollar"],
        [/\$/, "keyword", "@mathInlineDollar"],
        [/\\\[/, "keyword", "@mathBracket"],
        [/\\\(/, "keyword", "@mathParen"],

        // Escapes and control symbols.
        [/\\\\/, "keyword"],
        [/\\[%&$#_{}~]/, "string.escape"],
        [/\\[,. ;:!]/, "keyword"],
        [/\\[a-zA-Z@]+\*?/, "keyword"],
        [/\\[^a-zA-Z@]/, "keyword"],

        [/&/, "operator"],
        [/#/, "variable.parameter"],
        [/~/, "keyword"],
        [/[{}]/, "delimiter.curly"],
        [/[\[\]]/, "delimiter.square"],
        [/[()]/, "delimiter.parenthesis"],
        [/[<>|]/, "operator"],
        [/\s+/, "white"],
        [/[^\\%$&{}\[\]()#~<>|\s]+/, ""],
        [/./, ""],
      ],

      verbatim: [
        [
          /(\\)(end)(\s*)(\{)([^}]*)(\})/,
          [
            "delimiter",
            "keyword",
            "white",
            "delimiter",
            "type",
            { token: "delimiter", next: "@pop" },
          ],
        ],
        [/[^\\]+/, "string"],
        [/\\/, "string"],
      ],

      mathInlineDollar: [[/\$/, "keyword", "@pop"], ...mathBody],
      mathDisplayDollar: [[/\$\$/, "keyword", "@pop"], ...mathBody],
      mathBracket: [[/\\\]/, "keyword", "@pop"], ...mathBody],
      mathParen: [[/\\\)/, "keyword", "@pop"], ...mathBody],
    },
  });

  // ────────────────────────────────────────────────────────────────────
  //  LANGUAGE CONFIGURATION
  // ────────────────────────────────────────────────────────────────────
  monaco.languages.setLanguageConfiguration(LANG_ID, {
    comments: { lineComment: "%" },
    brackets: [
      ["{", "}"],
      ["[", "]"],
      ["(", ")"],
    ],
    autoClosingPairs: [
      { open: "{", close: "}" },
      { open: "[", close: "]" },
      { open: "(", close: ")" },
      { open: "$", close: "$", notIn: ["comment", "string"] },
      { open: "`", close: "'", notIn: ["comment", "string"] },
    ],
    surroundingPairs: [
      { open: "{", close: "}" },
      { open: "[", close: "]" },
      { open: "(", close: ")" },
      { open: "$", close: "$" },
      { open: "`", close: "'" },
    ],
    indentationRules: {
      increaseIndentPattern: /^\s*\\begin\{(?!document\b)[^}]+\}\s*$/,
      decreaseIndentPattern: /^\s*\\end\{[^}]+\}\s*$/,
    },
    onEnterRules: [
      {
        beforeText: /^\s*\\begin\{(?!document\b)[^}]+\}\s*$/,
        action: { indentAction: monaco.languages.IndentAction.Indent },
      },
      {
        beforeText: /^\s*\\end\{[^}]+\}\s*$/,
        action: { indentAction: monaco.languages.IndentAction.Outdent },
      },
    ],
    folding: {
      markers: {
        start: /^\s*%\s*region\b/,
        end: /^\s*%\s*endregion\b/,
      },
    },
  });

  // ────────────────────────────────────────────────────────────────────
  //  DOCUMENTATION KNOWLEDGE BASE
  // ────────────────────────────────────────────────────────────────────
  type Doc = { detail: string; doc: string };

  const docs: Record<string, Doc> = {
    documentclass: {
      detail: "\\documentclass[options]{class}",
      doc: 'Declares the document class.\n\n```latex\n\\documentclass[11pt,a4paper]{article}\n```',
    },
    begin: {
      detail: "\\begin{environment}",
      doc: "Starts an environment, which must be closed by `\\end{environment}`.\n\n```latex\n\\begin{itemize}\n\t\\item one\n\\end{itemize}\n```",
    },
    end: {
      detail: "\\end{environment}",
      doc: "Ends the environment opened by the matching `\\begin{environment}`.",
    },
    usepackage: {
      detail: "\\usepackage[options]{package}",
      doc: 'Loads a package.\n\n```latex\n\\usepackage[utf8]{inputenc}\n\\usepackage{amsmath}\n```',
    },
    title: { detail: "\\title{title}", doc: "Sets the document title used by `\\maketitle`." },
    author: { detail: "\\author{author}", doc: "Sets the document author used by `\\maketitle`." },
    date: {
      detail: "\\date{date}",
      doc: "Sets the document date; `\\date{\\today}` uses the current date.",
    },
    maketitle: { detail: "\\maketitle", doc: "Typesets the title, author and date." },
    tableofcontents: { detail: "\\tableofcontents", doc: "Inserts a table of contents." },
    listoffigures: { detail: "\\listoffigures", doc: "Inserts a list of figures." },
    listoftables: { detail: "\\listoftables", doc: "Inserts a list of tables." },
    part: {
      detail: "\\part{title}",
      doc: "Starts a part (book classes). Not numbered by default in articles.",
    },
    chapter: {
      detail: "\\chapter{title}",
      doc: "Starts a chapter (book and report classes).",
    },
    section: {
      detail: "\\section{title}",
      doc: "Starts a section.\n\n```latex\n\\section{Introduction}\n\\label{sec:intro}\n```",
    },
    subsection: {
      detail: "\\subsection{title}",
      doc: "Starts a subsection. The starred form `\\subsection*{...}` is unnumbered.",
    },
    subsubsection: { detail: "\\subsubsection{title}", doc: "Starts a subsubsection." },
    paragraph: { detail: "\\paragraph{title}", doc: "Starts a run-in paragraph heading." },
    subparagraph: { detail: "\\subparagraph{title}", doc: "Starts a run-in subparagraph heading." },
    appendix: { detail: "\\appendix", doc: "Starts the appendix; chapters become lettered." },
    frontmatter: { detail: "\\frontmatter", doc: "Switches to roman-numbered front matter (book classes)." },
    mainmatter: { detail: "\\mainmatter", doc: "Switches to arabic-numbered main matter (book classes)." },
    backmatter: { detail: "\\backmatter", doc: "Switches to unnumbered back matter (book classes)." },
    input: { detail: "\\input{file}", doc: "Textually includes another LaTeX file." },
    include: {
      detail: "\\include{file}",
      doc: "Includes a file starting on a new page, with `\\includeonly` support.",
    },
    includeonly: {
      detail: "\\includeonly{file,file}",
      doc: "Restricts which `\\include`d files are typeset.",
    },

    newcommand: {
      detail: "\\newcommand{\\name}[args][default]{body}",
      doc: 'Defines a new macro.\n\n```latex\n\\newcommand{\\R}{\\mathbb{R}}\n\\newcommand{\\vect}[1]{\\mathbf{#1}}\n```',
    },
    renewcommand: {
      detail: "\\renewcommand{\\name}[args]{body}",
      doc: "Redefines an existing macro.",
    },
    providecommand: {
      detail: "\\providecommand{\\name}[args]{body}",
      doc: "Defines a macro only if it does not already exist.",
    },
    newenvironment: {
      detail: "\\newenvironment{name}[args]{begin}{end}",
      doc: "Defines a new environment.",
    },
    def: { detail: "\\def\\name{body}", doc: "Primitive (TeX) macro definition." },
    let: { detail: "\\let\\name=\\other", doc: "Copies the meaning of one control sequence to another." },
    newtheorem: {
      detail: "\\newtheorem{name}[counter]{title}[section]",
      doc: 'Declares a theorem-like environment.\n\n```latex\n\\newtheorem{theorem}{Theorem}[section]\n```',
    },

    textbf: { detail: "\\textbf{text}", doc: "Bold text." },
    textit: { detail: "\\textit{text}", doc: "Italic text." },
    emph: { detail: "\\emph{text}", doc: "Emphasised text (context-dependent)." },
    underline: { detail: "\\underline{text}", doc: "Underlined text." },
    texttt: { detail: "\\texttt{text}", doc: "Monospaced / typewriter text." },
    textsf: { detail: "\\textsf{text}", doc: "Sans-serif text." },
    textrm: { detail: "\\textrm{text}", doc: "Roman (serif) text." },
    textsc: { detail: "\\textsc{text}", doc: "Small-caps text." },
    textsl: { detail: "\\textsl{text}", doc: "Slanted text." },
    textup: { detail: "\\textup{text}", doc: "Upright text." },
    textmd: { detail: "\\textmd{text}", doc: "Medium-weight text." },
    textnormal: { detail: "\\textnormal{text}", doc: "Resets font to the document default." },
    textcolor: {
      detail: "\\textcolor{colour}{text}",
      doc: 'Coloured text (xcolor).\n\n```latex\n\\textcolor{red}{warning}\n```',
    },
    color: { detail: "\\color{colour}", doc: "Switches the current text colour (xcolor)." },
    colorbox: { detail: "\\colorbox{colour}{text}", doc: "A coloured background behind text." },
    fcolorbox: {
      detail: "\\fcolorbox{frame}{background}{text}",
      doc: "A framed and coloured box around text.",
    },
    footnote: {
      detail: "\\footnote{text}",
      doc: "Inserts a footnote.\n\n```latex\nSee the manual\\footnote{Chapter 3.}\n```",
    },
    marginpar: { detail: "\\marginpar{text}", doc: "Inserts a note in the margin." },
    url: { detail: "\\url{address}", doc: "Typesets a URL (hyperref)." },
    href: {
      detail: "\\href{address}{text}",
      doc: 'A hyperlink (hyperref).\n\n```latex\n\\href{https://example.com}{example}\n```',
    },
    hspace: { detail: "\\hspace{length}", doc: "Inserts horizontal space." },
    vspace: { detail: "\\vspace{length}", doc: "Inserts vertical space." },
    hfill: { detail: "\\hfill", doc: "Stretches to fill the remaining horizontal space." },
    vfill: { detail: "\\vfill", doc: "Stretches to fill the remaining vertical space." },
    newline: { detail: "\\newline", doc: "Breaks the line without starting a new paragraph." },
    linebreak: { detail: "\\linebreak[n]", doc: "Suggests a line break." },
    pagebreak: { detail: "\\pagebreak[n]", doc: "Suggests a page break." },
    newpage: { detail: "\\newpage", doc: "Starts a new page." },
    clearpage: { detail: "\\clearpage", doc: "Flushes floats and starts a new page." },
    noindent: { detail: "\\noindent", doc: "Suppresses paragraph indentation." },
    indent: { detail: "\\indent", doc: "Forces paragraph indentation." },
    smallskip: { detail: "\\smallskip", doc: "Inserts a small vertical space." },
    medskip: { detail: "\\medskip", doc: "Inserts a medium vertical space." },
    bigskip: { detail: "\\bigskip", doc: "Inserts a large vertical space." },
    centering: { detail: "\\centering", doc: "Centres the following content in its environment." },
    raggedright: { detail: "\\raggedright", doc: "Left-aligns the following paragraphs." },
    raggedleft: { detail: "\\raggedleft", doc: "Right-aligns the following paragraphs." },
    item: { detail: "\\item[label]", doc: "Starts a list item inside itemize, enumerate or description." },

    caption: {
      detail: "\\caption{text}",
      doc: "Sets the caption of a figure or table environment.",
    },
    includegraphics: {
      detail: "\\includegraphics[options]{file}",
      doc: 'Includes an image (graphicx).\n\n```latex\n\\includegraphics[width=0.5\\textwidth]{image.png}\n```',
    },
    hline: { detail: "\\hline", doc: "Draws a horizontal rule across a tabular row." },
    cline: { detail: "\\cline{i-j}", doc: "Draws a horizontal rule across columns i to j." },
    multicolumn: {
      detail: "\\multicolumn{n}{align}{text}",
      doc: "Spans a table cell across n columns.",
    },
    multirow: {
      detail: "\\multirow{n}{width}{text}",
      doc: "Spans a table cell across n rows (multirow package).",
    },
    toprule: { detail: "\\toprule", doc: "Top rule of a booktabs table." },
    midrule: { detail: "\\midrule", doc: "Middle rule of a booktabs table." },
    bottomrule: { detail: "\\bottomrule", doc: "Bottom rule of a booktabs table." },

    label: {
      detail: "\\label{key}",
      doc: 'Defines a cross-reference key.\n\n```latex\n\\section{Results}\n\\label{sec:results}\n```',
    },
    ref: {
      detail: "\\ref{key}",
      doc: "Typesets the number of the referenced label.",
    },
    eqref: { detail: "\\eqref{key}", doc: "Typesets a reference in parentheses (amsmath)." },
    pageref: { detail: "\\pageref{key}", doc: "Typesets the page number of a label." },
    autoref: { detail: "\\autoref{key}", doc: "Typesets a reference with its type (hyperref)." },
    nameref: { detail: "\\nameref{key}", doc: "Typesets the name of the referenced section." },
    cref: { detail: "\\cref{key}", doc: "A smart reference to one or more labels (cleveref)." },
    Cref: { detail: "\\Cref{key}", doc: "A capitalised smart reference (cleveref)." },
    cite: {
      detail: "\\cite[note]{key,key}",
      doc: 'Cites bibliography entries.\n\n```latex\nSee \\cite{knuth1984} for details.\n```',
    },
    citep: { detail: "\\citep{key}", doc: "Parenthetical citation (natbib)." },
    citet: { detail: "\\citet{key}", doc: "Textual citation (natbib)." },
    nocite: { detail: "\\nocite{key}", doc: "Adds a bibliography entry without citing it in text." },
    bibliography: { detail: "\\bibliography{file}", doc: "Inserts a BibTeX bibliography." },
    bibliographystyle: { detail: "\\bibliographystyle{style}", doc: "Selects the BibTeX style." },
    bibitem: { detail: "\\bibitem{key}", doc: "Defines a bibliography entry in thebibliography." },
    addbibresource: { detail: "\\addbibresource{file.bib}", doc: "Registers a BibLaTeX resource." },
    printbibliography: { detail: "\\printbibliography", doc: "Prints the BibLaTeX bibliography." },

    frac: {
      detail: "\\frac{numerator}{denominator}",
      doc: 'A fraction.\n\n```latex\n\\frac{n(n+1)}{2}\n```',
    },
    dfrac: { detail: "\\dfrac{num}{den}", doc: "A display-style fraction (amsmath)." },
    tfrac: { detail: "\\tfrac{num}{den}", doc: "A text-style fraction (amsmath)." },
    sqrt: { detail: "\\sqrt[n]{value}", doc: "A square root; the optional degree gives an n-th root." },
    left: { detail: "\\left delimiter", doc: "Opens a delimiter that grows with its content." },
    right: { detail: "\\right delimiter", doc: "Closes a delimiter opened by `\\left`." },
    text: { detail: "\\text{text}", doc: "Inserts upright text inside math mode." },
    mathbf: { detail: "\\mathbf{math}", doc: "Bold math." },
    mathrm: { detail: "\\mathrm{math}", doc: "Upright math." },
    mathcal: { detail: "\\mathcal{math}", doc: "Calligraphic math." },
    mathbb: { detail: "\\mathbb{math}", doc: "Blackboard-bold math (amssymb)." },
    mathit: { detail: "\\mathit{math}", doc: "Italic math." },
    mathsf: { detail: "\\mathsf{math}", doc: "Sans-serif math." },
    mathtt: { detail: "\\mathtt{math}", doc: "Monospaced math." },
    overline: { detail: "\\overline{math}", doc: "An overline accent." },
    underbrace: { detail: "\\underbrace{math}_{label}", doc: "An underbrace with a label." },
    overbrace: { detail: "\\overbrace{math}^{label}", doc: "An overbrace with a label." },
    tag: { detail: "\\tag{label}", doc: "Overrides the equation number (amsmath)." },
    nonumber: { detail: "\\nonumber", doc: "Suppresses the equation number." },
    notag: { detail: "\\notag", doc: "Suppresses an equation number (amsmath)." },

    sum: { detail: "\\sum_{lower}^{upper}", doc: "A summation." },
    prod: { detail: "\\prod_{lower}^{upper}", doc: "A product." },
    int: { detail: "\\int_{lower}^{upper}", doc: "An integral." },
    oint: { detail: "\\oint", doc: "A contour integral." },
    lim: { detail: "\\lim_{x \\to a}", doc: "A limit." },
    infty: { detail: "\\infty", doc: "The infinity symbol." },
    partial: { detail: "\\partial", doc: "The partial-derivative symbol." },
    nabla: { detail: "\\nabla", doc: "The gradient (nabla) operator." },
    pm: { detail: "\\pm", doc: "Plus-minus sign." },
    times: { detail: "\\times", doc: "Multiplications cross." },
    cdot: { detail: "\\cdot", doc: "A centred dot." },
    leq: { detail: "\\leq", doc: "Less than or equal to." },
    geq: { detail: "\\geq", doc: "Greater than or equal to." },
    neq: { detail: "\\neq", doc: "Not equal to." },
    approx: { detail: "\\approx", doc: "Approximately equal to." },
    in: { detail: "\\in", doc: "Set membership." },
    subset: { detail: "\\subset", doc: "Subset." },
    cup: { detail: "\\cup", doc: "Set union." },
    cap: { detail: "\\cap", doc: "Set intersection." },
    forall: { detail: "\\forall", doc: "For all quantifier." },
    exists: { detail: "\\exists", doc: "There exists quantifier." },
    rightarrow: { detail: "\\rightarrow", doc: "A right arrow." },
    Rightarrow: { detail: "\\Rightarrow", doc: "A double right arrow." },
    leftarrow: { detail: "\\leftarrow", doc: "A left arrow." },
    mapsto: { detail: "\\mapsto", doc: "A mapping arrow." },
    cdots: { detail: "\\cdots", doc: "Centred dots." },
    ldots: { detail: "\\ldots", doc: "Baseline dots." },

    verb: { detail: "\\verb|text|", doc: "Verbatim inline text using any delimiter." },
    today: { detail: "\\today", doc: "The current date." },
    LaTeX: { detail: "\\LaTeX", doc: "The LaTeX logo." },
    TeX: { detail: "\\TeX", doc: "The TeX logo." },
    setlength: { detail: "\\setlength{\\length}{value}", doc: "Sets a length register." },
    addtolength: { detail: "\\addtolength{\\length}{value}", doc: "Adds to a length register." },
    setcounter: { detail: "\\setcounter{counter}{value}", doc: "Sets a counter." },
    addtocounter: { detail: "\\addtocounter{counter}{value}", doc: "Adds to a counter." },
    pagestyle: { detail: "\\pagestyle{style}", doc: "Sets the page style (plain, empty, headings, ...)." },
    thispagestyle: { detail: "\\thispagestyle{style}", doc: "Sets the page style of the current page." },
    pagenumbering: { detail: "\\pagenumbering{style}", doc: "Sets the page-number style (arabic, roman, ...)." },
    linespread: { detail: "\\linespread{factor}", doc: "Scales the line spacing." },
  };

  const envDocs: Record<string, Doc> = {
    document: { detail: "document", doc: "The document body. Every LaTeX file needs exactly one." },
    itemize: { detail: "itemize", doc: "An unordered (bulleted) list of `\\item`s." },
    enumerate: { detail: "enumerate", doc: "An ordered (numbered) list of `\\item`s." },
    description: { detail: "description", doc: "A list of labelled items: `\\item[Term] description`." },
    figure: { detail: "figure", doc: "A floating figure, usually with `\\caption` and `\\label`." },
    table: { detail: "table", doc: "A floating table, usually wrapping a `tabular`." },
    tabular: { detail: "tabular", doc: "A table with column specifiers, rows separated by `\\\\`." },
    tabularx: { detail: "tabularx", doc: "A table with an automatic-width column (tabularx)." },
    longtable: { detail: "longtable", doc: "A table that can break across pages." },
    minipage: { detail: "minipage", doc: "A fixed-width box that behaves like a small page." },
    center: { detail: "center", doc: "Centres its content." },
    flushleft: { detail: "flushleft", doc: "Left-aligns its content." },
    flushright: { detail: "flushright", doc: "Right-aligns its content." },
    abstract: { detail: "abstract", doc: "The document abstract." },
    quote: { detail: "quote", doc: "A short quotation with paragraph indentation." },
    quotation: { detail: "quotation", doc: "A longer quotation." },
    verse: { detail: "verse", doc: "Poetry with hanging indentation." },
    verbatim: { detail: "verbatim", doc: "Typesets its content literally, without LaTeX interpretation." },
    lstlisting: { detail: "lstlisting", doc: "A source-code listing (listings)." },
    minted: { detail: "minted", doc: "A syntax-highlighted source-code listing (minted)." },
    equation: { detail: "equation", doc: "A single numbered display equation." },
    align: { detail: "align", doc: "Aligned display equations; align columns with `&` and rows with `\\\\`." },
    alignat: { detail: "alignat", doc: "Aligned equations with explicit column-pair spacing." },
    gather: { detail: "gather", doc: "Several centred display equations." },
    multline: { detail: "multline", doc: "A single equation broken across several lines." },
    split: { detail: "split", doc: "A multi-line equation inside another display environment." },
    cases: { detail: "cases", doc: "A piecewise definition with a left brace." },
    matrix: { detail: "matrix", doc: "A matrix without delimiters." },
    pmatrix: { detail: "pmatrix", doc: "A matrix delimited by parentheses." },
    bmatrix: { detail: "bmatrix", doc: "A matrix delimited by square brackets." },
    vmatrix: { detail: "vmatrix", doc: "A matrix delimited by vertical bars (a determinant)." },
    Vmatrix: { detail: "Vmatrix", doc: "A matrix delimited by double vertical bars." },
    array: { detail: "array", doc: "A math table with column specifiers." },
    theorem: { detail: "theorem", doc: "A theorem statement (amsthm)." },
    lemma: { detail: "lemma", doc: "A lemma (amsthm)." },
    proof: { detail: "proof", doc: "A proof, ended by a QED symbol (amsthm)." },
    definition: { detail: "definition", doc: "A definition (amsthm)." },
    corollary: { detail: "corollary", doc: "A corollary (amsthm)." },
    remark: { detail: "remark", doc: "A remark (amsthm)." },
    example: { detail: "example", doc: "An example (amsthm)." },
    tikzpicture: { detail: "tikzpicture", doc: "A TikZ drawing." },
    thebibliography: { detail: "thebibliography", doc: "A manually written bibliography of `\\bibitem`s." },
  };

  // ────────────────────────────────────────────────────────────────────
  //  SHARED SCANNING HELPERS
  // ────────────────────────────────────────────────────────────────────
  const SECTION_LEVELS: Record<string, number> = {
    part: 0,
    chapter: 1,
    section: 2,
    subsection: 3,
    subsubsection: 4,
    paragraph: 5,
    subparagraph: 6,
  };

  const SECTION_RE =
    /^\s*\\(part|chapter|section|subsection|subsubsection|paragraph|subparagraph)\*?\s*(?:\[[^\]]*\]\s*)?\{([^}]*)\}/;
  const LABEL_DEF_RE = /\\(label)\*?\s*\{([^}]*)\}/g;
  const LABEL_DEF_ONE = /\\(label)\*?\s*\{([^}]*)\}/;
  const BIBITEM_RE = /\\bibitem(?:\[[^\]]*\])?\s*\{([^}]*)\}/g;
  const LABEL_REF_RE =
    /\\(?:label|ref|eqref|pageref|autoref|cref|Cref|nameref|vref)\*?\s*(?:\[[^\]]*\]\s*)*\{([^}]*)\}/g;
  const CITATION_RE =
    /\\(?:cite|citep|citet|Cite|parencite|textcite|autocite|nocite)\*?\s*(?:\[[^\]]*\]\s*)*\{([^}]*)\}/g;
  const NEWCOMMAND_RE =
    /^\s*\\(?:re|provide)?newcommand\*?\s*(?:\[[^\]]*\]\s*)?\{\\([A-Za-z@]+)\}(?:\[(\d+)\])?/;
  const DEF_RE = /^\s*\\def\s*\\([A-Za-z@]+)/;

  type Occurrence = { lineNumber: number; startColumn: number; endColumn: number };
  type Mode = "label" | "cite";

  interface LatexSymbol {
    name: string;
    kind: "part" | "chapter" | "section" | "subsection" | "subsubsection" | "paragraph" | "subparagraph" | "label" | "environment" | "newcommand";
    line: number;
    column: number;
    endColumn: number;
    detail: string;
  }

  function stripComment(line: string): string {
    for (let i = 0; i < line.length; i++) {
      if (line[i] === "\\") {
        i++;
        continue;
      }
      if (line[i] === "%") return line.slice(0, i);
    }
    return line;
  }

  function argSegments(arg: string, base: number) {
    const segments: { value: string; start: number; end: number }[] = [];
    let i = 0;
    while (i <= arg.length) {
      let next = arg.indexOf(",", i);
      if (next < 0) next = arg.length;
      const raw = arg.slice(i, next);
      const lead = raw.length - raw.trimStart().length;
      const value = raw.trim();
      if (value) {
        const start = base + i + lead;
        segments.push({ value, start, end: start + value.length });
      }
      i = next + 1;
    }
    return segments;
  }

  function commandAt(model: Monaco.editor.ITextModel, position: Monaco.IPosition) {
    const line = model.getLineContent(position.lineNumber);
    const re = /\\([a-zA-Z@]+)(\*?)/g;
    let match: RegExpExecArray | null;
    while ((match = re.exec(line)) !== null) {
      const startColumn = match.index + 1;
      const endColumn = match.index + match[0].length + 1;
      if (position.column >= startColumn && position.column < endColumn) {
        return { name: match[1], startColumn, endColumn };
      }
    }
    return null;
  }

  function environmentAt(model: Monaco.editor.ITextModel, position: Monaco.IPosition) {
    const line = model.getLineContent(position.lineNumber);
    const re = /\\(begin|end)(\s*)(\{)([^}]*)(\})/g;
    let match: RegExpExecArray | null;
    while ((match = re.exec(line)) !== null) {
      const nameStart = match.index + match[0].indexOf("{") + 1;
      const nameEnd = nameStart + match[4].length;
      if (position.column - 1 >= nameStart && position.column - 1 <= nameEnd) {
        return {
          name: match[4],
          startColumn: nameStart + 1,
          endColumn: nameEnd + 1,
        };
      }
    }
    return null;
  }

  function commandArgAt(model: Monaco.editor.ITextModel, position: Monaco.IPosition) {
    const line = model.getLineContent(position.lineNumber);
    const re = /\\([a-zA-Z@]+)(\*?)\s*(?:\[[^\]]*\]\s*)*\{([^}]*)\}/g;
    const offset = position.column - 1;
    let match: RegExpExecArray | null;
    while ((match = re.exec(line)) !== null) {
      const argStart = match.index + match[0].indexOf("{") + 1;
      const argEnd = argStart + match[3].length;
      if (offset >= argStart && offset <= argEnd) {
        return {
          command: match[1],
          arg: match[3],
          argStart,
          argEnd,
          lineNumber: position.lineNumber,
        };
      }
    }
    return null;
  }

  const LABEL_COMMANDS = new Set([
    "label",
    "ref",
    "eqref",
    "pageref",
    "autoref",
    "cref",
    "Cref",
    "nameref",
    "vref",
  ]);
  const CITATION_COMMANDS = new Set([
    "cite",
    "citep",
    "citet",
    "Cite",
    "parencite",
    "textcite",
    "autocite",
    "nocite",
    "bibitem",
  ]);

  function keyAtPosition(model: Monaco.editor.ITextModel, position: Monaco.IPosition) {
    const found = commandArgAt(model, position);
    if (!found) return null;
    const mode: Mode | null = LABEL_COMMANDS.has(found.command)
      ? "label"
      : CITATION_COMMANDS.has(found.command)
        ? "cite"
        : null;
    if (!mode) return null;
    const offset = position.column - 1 - found.argStart;
    const segment = argSegments(found.arg, 0).find(
      (s) => offset >= s.start && offset <= s.end,
    );
    if (!segment) return null;
    return {
      command: found.command,
      mode,
      key: segment.value,
      startColumn: found.argStart + segment.start + 1,
      endColumn: found.argStart + segment.end + 1,
      lineNumber: found.lineNumber,
    };
  }

  function keySpans(model: Monaco.editor.ITextModel, key: string, mode: Mode): Occurrence[] {
    const spans: Occurrence[] = [];
    const lines = model.getLinesContent();
    const patterns = mode === "label" ? [LABEL_REF_RE] : [CITATION_RE, BIBITEM_RE];
    for (let i = 0; i < lines.length; i++) {
      for (const re of patterns) {
        re.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = re.exec(lines[i])) !== null) {
          const arg = match[1];
          const base = match.index + match[0].indexOf("{") + 1;
          for (const segment of argSegments(arg, base)) {
            if (segment.value === key) {
              spans.push({
                lineNumber: i + 1,
                startColumn: segment.start + 1,
                endColumn: segment.end + 1,
              });
            }
          }
        }
      }
    }
    return spans;
  }

  function findDeclaration(
    model: Monaco.editor.ITextModel,
    key: string,
    mode: Mode,
  ): Occurrence | null {
    const lines = model.getLinesContent();
    const re = mode === "label" ? LABEL_DEF_RE : BIBITEM_RE;
    for (let i = 0; i < lines.length; i++) {
      re.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = re.exec(lines[i])) !== null) {
        const arg = match[2] ?? match[1];
        const base = match.index + match[0].indexOf("{") + 1;
        for (const segment of argSegments(arg, base)) {
          if (segment.value === key) {
            return {
              lineNumber: i + 1,
              startColumn: segment.start + 1,
              endColumn: segment.end + 1,
            };
          }
        }
      }
    }
    return null;
  }

  function collectLabels(model: Monaco.editor.ITextModel): string[] {
    const labels = new Set<string>();
    for (const line of model.getLinesContent()) {
      LABEL_DEF_RE.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = LABEL_DEF_RE.exec(line)) !== null) {
        for (const segment of argSegments(match[2], 0)) labels.add(segment.value);
      }
    }
    return [...labels];
  }

  function collectCitations(model: Monaco.editor.ITextModel): string[] {
    const keys = new Set<string>();
    for (const line of model.getLinesContent()) {
      BIBITEM_RE.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = BIBITEM_RE.exec(line)) !== null) {
        for (const segment of argSegments(match[1], 0)) keys.add(segment.value);
      }
    }
    return [...keys];
  }

  function escapeRegex(value: string) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function commandOccurrences(
    model: Monaco.editor.ITextModel,
    name: string,
  ): Occurrence[] {
    const re = new RegExp("\\\\(" + escapeRegex(name) + ")(?![a-zA-Z@])", "g");
    const occurrences: Occurrence[] = [];
    const lines = model.getLinesContent();
    for (let i = 0; i < lines.length; i++) {
      re.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = re.exec(lines[i])) !== null) {
        occurrences.push({
          lineNumber: i + 1,
          startColumn: match.index + 2,
          endColumn: match.index + 1 + match[0].length,
        });
      }
    }
    return occurrences;
  }

  function parseSymbols(model: Monaco.editor.ITextModel): LatexSymbol[] {
    const symbols: LatexSymbol[] = [];
    const lines = model.getLinesContent();
    for (let i = 0; i < lines.length; i++) {
      const code = stripComment(lines[i]);
      if (!code.trim()) continue;

      const section = code.match(SECTION_RE);
      if (section) {
        const name = section[2].trim();
        if (name) {
          const column = section.index! + section[0].indexOf("{") + 2;
          symbols.push({
            name,
            kind: section[1] as LatexSymbol["kind"],
            line: i + 1,
            column,
            endColumn: column + name.length,
            detail: code.trim(),
          });
          continue;
        }
      }

      const label = code.match(LABEL_DEF_ONE);
      if (label) {
        for (const segment of argSegments(label[2], 0)) {
          const column = code.indexOf(segment.value) + 1;
          symbols.push({
            name: segment.value,
            kind: "label",
            line: i + 1,
            column,
            endColumn: column + segment.value.length,
            detail: code.trim(),
          });
        }
        continue;
      }

      const environment = code.match(/\\begin\s*\{([^}]*)\}/);
      if (environment) {
        const name = environment[1].trim();
        const column = environment.index! + environment[0].indexOf("{") + 2;
        symbols.push({
          name,
          kind: "environment",
          line: i + 1,
          column,
          endColumn: column + name.length,
          detail: code.trim(),
        });
        continue;
      }

      const command = code.match(NEWCOMMAND_RE) ?? code.match(DEF_RE);
      if (command) {
        const name = command[1];
        const column = code.indexOf("\\" + name) + 2;
        symbols.push({
          name,
          kind: "newcommand",
          line: i + 1,
          column,
          endColumn: column + name.length,
          detail: code.trim(),
        });
      }
    }
    return symbols;
  }

  // ────────────────────────────────────────────────────────────────────
  //  CODE SNIPPETS
  // ────────────────────────────────────────────────────────────────────
  const snippets: {
    label: string;
    detail: string;
    insertText: string;
    doc: string;
  }[] = [
    {
      label: "document",
      detail: "Document template",
      insertText:
        "\\documentclass{${1:article}}\n\n\\begin{document}\n\n${0}\n\n\\end{document}",
      doc: "A minimal complete document.",
    },
    {
      label: "documentclass",
      detail: "Document class",
      insertText: "\\documentclass[${1:11pt}]{${2:article}}",
      doc: "Selects the document class.",
    },
    {
      label: "usepackage",
      detail: "Package",
      insertText: "\\usepackage[${1:options}]{${0:amsmath}}",
      doc: "Loads a package.",
    },
    {
      label: "begin",
      detail: "Environment",
      insertText: "\\begin{${1:itemize}}\n\t${0}\n\\end{${1:itemize}}",
      doc: "An environment block.",
    },
    {
      label: "section",
      detail: "Section",
      insertText: "\\section{${1:Title}}\n\\label{sec:${2:title}}\n\n${0}",
      doc: "A numbered section with a label.",
    },
    {
      label: "subsection",
      detail: "Subsection",
      insertText: "\\subsection{${1:Title}}\n\\label{subsec:${2:title}}\n\n${0}",
      doc: "A numbered subsection with a label.",
    },
    {
      label: "itemize",
      detail: "Bullet list",
      insertText: "\\begin{itemize}\n\t\\item ${1:first}\n\t\\item ${0:second}\n\\end{itemize}",
      doc: "An unordered list.",
    },
    {
      label: "enumerate",
      detail: "Numbered list",
      insertText:
        "\\begin{enumerate}\n\t\\item ${1:first}\n\t\\item ${0:second}\n\\end{enumerate}",
      doc: "An ordered list.",
    },
    {
      label: "description",
      detail: "Description list",
      insertText:
        "\\begin{description}\n\t\\item[${1:Term}] ${0:description}\n\\end{description}",
      doc: "A labelled list.",
    },
    {
      label: "item",
      detail: "List item",
      insertText: "\\item ${0}",
      doc: "A list item.",
    },
    {
      label: "figure",
      detail: "Figure",
      insertText:
        "\\begin{figure}[${1:h}]\n\t\\centering\n\t\\includegraphics[width=${2:0.5\\textwidth}]{${3:image.png}}\n\t\\caption{${4:Caption}}\n\t\\label{fig:${0:name}}\n\\end{figure}",
      doc: "A figure with an image, caption and label.",
    },
    {
      label: "table",
      detail: "Table",
      insertText:
        "\\begin{table}[${1:h}]\n\t\\centering\n\t\\begin{tabular}{${2:lcr}}\n\t\t\\hline\n\t\t${3:A} & ${4:B} \\\\\n\t\t\\hline\n\t\\end{tabular}\n\t\\caption{${5:Caption}}\n\t\\label{tab:${0:name}}\n\\end{table}",
      doc: "A floating table with a tabular.",
    },
    {
      label: "tabular",
      detail: "Tabular",
      insertText:
        "\\begin{tabular}{${1:lcr}}\n\t\\hline\n\t${2:A} & ${3:B} \\\\\n\t\\hline\n\\end{tabular}",
      doc: "A table body.",
    },
    {
      label: "equation",
      detail: "Equation",
      insertText: "\\begin{equation}\n\t\\label{eq:${2:name}}\n\t${0}\n\\end{equation}",
      doc: "A single numbered display equation.",
    },
    {
      label: "align",
      detail: "Aligned equations",
      insertText:
        "\\begin{align}\n\t${1:y} &= ${2:x^2} \\\\\n\t  &= ${0:(x)^2}\n\\end{align}",
      doc: "Aligned display equations.",
    },
    {
      label: "cases",
      detail: "Cases",
      insertText:
        "\\begin{cases}\n\t${1:value} & \\text{if } ${2:condition} \\\\\n\t${0:other} & \\text{otherwise}\n\\end{cases}",
      doc: "A piecewise definition.",
    },
    {
      label: "matrix",
      detail: "Matrix",
      insertText:
        "\\begin{${1:pmatrix}}\n\t${2:a} & ${3:b} \\\\\n\t${4:c} & ${0:d}\n\\end{${1:pmatrix}}",
      doc: "A matrix with delimiters.",
    },
    {
      label: "frac",
      detail: "Fraction",
      insertText: "\\frac{${1:numerator}}{${0:denominator}}",
      doc: "A fraction.",
    },
    {
      label: "sqrt",
      detail: "Square root",
      insertText: "\\sqrt{${0:value}}",
      doc: "A square root.",
    },
    {
      label: "textbf",
      detail: "Bold text",
      insertText: "\\textbf{${0:text}}",
      doc: "Bold text.",
    },
    {
      label: "textit",
      detail: "Italic text",
      insertText: "\\textit{${0:text}}",
      doc: "Italic text.",
    },
    {
      label: "emph",
      detail: "Emphasised text",
      insertText: "\\emph{${0:text}}",
      doc: "Emphasised text.",
    },
    {
      label: "label",
      detail: "Cross-reference label",
      insertText: "\\label{${1:type}:${0:name}}",
      doc: "Defines a cross-reference key.",
    },
    {
      label: "ref",
      detail: "Reference",
      insertText: "\\ref{${0:key}}",
      doc: "References a label.",
    },
    {
      label: "cite",
      detail: "Citation",
      insertText: "\\cite{${0:key}}",
      doc: "Cites a bibliography entry.",
    },
    {
      label: "footnote",
      detail: "Footnote",
      insertText: "\\footnote{${0:text}}",
      doc: "A footnote.",
    },
    {
      label: "includegraphics",
      detail: "Image",
      insertText: "\\includegraphics[width=${1:0.5\\textwidth}]{${0:image.png}}",
      doc: "Includes an image.",
    },
    {
      label: "href",
      detail: "Hyperlink",
      insertText: "\\href{${1:https://example.com}}{${0:text}}",
      doc: "A hyperlink.",
    },
    {
      label: "url",
      detail: "URL",
      insertText: "\\url{${0:https://example.com}}",
      doc: "A URL.",
    },
    {
      label: "newcommand",
      detail: "Macro definition",
      insertText: "\\newcommand{\\${1:name}}[${2:0}]{${0:body}}",
      doc: "Defines a macro.",
    },
    {
      label: "newenvironment",
      detail: "Environment definition",
      insertText:
        "\\newenvironment{${1:name}}{${2:begin}}{${0:end}}",
      doc: "Defines an environment.",
    },
    {
      label: "verbatim",
      detail: "Verbatim block",
      insertText: "\\begin{verbatim}\n${0}\n\\end{verbatim}",
      doc: "Literal text, without LaTeX interpretation.",
    },
  ];

  // ────────────────────────────────────────────────────────────────────
  //  COMPLETION PROVIDER
  // ────────────────────────────────────────────────────────────────────
  const PACKAGES = [
    "amsmath",
    "amssymb",
    "amsthm",
    "mathtools",
    "bm",
    "graphicx",
    "hyperref",
    "geometry",
    "xcolor",
    "booktabs",
    "tabularx",
    "longtable",
    "multirow",
    "array",
    "float",
    "caption",
    "subcaption",
    "enumitem",
    "listings",
    "minted",
    "tikz",
    "pgfplots",
    "biblatex",
    "natbib",
    "cleveref",
    "siunitx",
    "microtype",
    "fontspec",
    "unicode-math",
    "lipsum",
    "fancyhdr",
    "titlesec",
    "setspace",
    "parskip",
    "inputenc",
    "fontenc",
    "babel",
    "csquotes",
    "tcolorbox",
    "algorithm2e",
    "algorithmicx",
    "physics",
    "cancel",
    "soul",
    "ulem",
    "wrapfig",
    "rotating",
    "pdfpages",
    "standalone",
  ];

  const CLASSES = [
    "article",
    "report",
    "book",
    "letter",
    "slides",
    "beamer",
    "memoir",
    "scrartcl",
    "scrreprt",
    "scrbook",
    "standalone",
    "minimal",
  ];

  monaco.languages.registerCompletionItemProvider(LANG_ID, {
    triggerCharacters: ["\\", "{", "[", "$", ","],
    provideCompletionItems: function (model, position) {
      const line = model.getLineContent(position.lineNumber);
      const before = line.slice(0, position.column - 1);
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };
      const suggestions: Monaco.languages.CompletionItem[] = [];

      const trailingArgRange = (typed: string) => ({
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: before.length - typed.length + 1,
        endColumn: position.column,
      });

      // \begin{...}: environment names.
      const environment = before.match(/\\begin\s*\{([^}]*)$/);
      if (environment) {
        const argRange = trailingArgRange(environment[1]);
        for (const [name, info] of Object.entries(envDocs)) {
          suggestions.push({
            label: name,
            kind: monaco.languages.CompletionItemKind.Module,
            insertText: name,
            detail: info.detail,
            documentation: { value: info.doc },
            range: argRange,
            sortText: "0_" + name,
          });
        }
        return { suggestions };
      }

      // \ref{...}: defined labels.
      const reference = before.match(
        /\\(?:ref|eqref|pageref|autoref|cref|Cref|nameref|vref)\*?\s*\{([^}]*)$/,
      );
      if (reference) {
        const typed = reference[1];
        const comma = typed.lastIndexOf(",");
        const lastTyped = comma >= 0 ? typed.slice(comma + 1) : typed;
        const argRange = trailingArgRange(lastTyped);
        for (const label of collectLabels(model)) {
          suggestions.push({
            label,
            kind: monaco.languages.CompletionItemKind.Reference,
            insertText: label,
            detail: "(label) " + label,
            range: argRange,
            sortText: "0_" + label,
          });
        }
        return { suggestions };
      }

      // \cite{...}: bibliography keys.
      const citation = before.match(
        /\\(?:cite|citep|citet|Cite|parencite|textcite|autocite|nocite)\*?\s*(?:\[[^\]]*\]\s*)*\{([^}]*)$/,
      );
      if (citation) {
        const typed = citation[1];
        const comma = typed.lastIndexOf(",");
        const lastTyped = comma >= 0 ? typed.slice(comma + 1) : typed;
        const argRange = trailingArgRange(lastTyped);
        for (const key of collectCitations(model)) {
          suggestions.push({
            label: key,
            kind: monaco.languages.CompletionItemKind.Reference,
            insertText: key,
            detail: "(citation) " + key,
            range: argRange,
            sortText: "0_" + key,
          });
        }
        return { suggestions };
      }

      // \documentclass{...}: document classes.
      const classMatch = before.match(/\\documentclass\s*(?:\[[^\]]*\]\s*)*\{([^}]*)$/);
      if (classMatch) {
        const argRange = trailingArgRange(classMatch[1]);
        for (const name of CLASSES) {
          suggestions.push({
            label: name,
            kind: monaco.languages.CompletionItemKind.Class,
            insertText: name,
            detail: "(class) " + name,
            range: argRange,
            sortText: "0_" + name,
          });
        }
        return { suggestions };
      }

      // \usepackage{...}: package names.
      const packageMatch = before.match(
        /\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\]\s*)*\{([^}]*)$/,
      );
      if (packageMatch) {
        const argRange = trailingArgRange(packageMatch[1]);
        for (const name of PACKAGES) {
          suggestions.push({
            label: name,
            kind: monaco.languages.CompletionItemKind.Module,
            insertText: name,
            detail: "(package) " + name,
            range: argRange,
            sortText: "0_" + name,
          });
        }
        return { suggestions };
      }

      // After a backslash: commands, user macros and snippets.
      if (/\\[a-zA-Z@]*$/.test(before)) {
        for (const [name, info] of Object.entries(docs)) {
          suggestions.push({
            label: name,
            kind: monaco.languages.CompletionItemKind.Function,
            insertText: name,
            detail: info.detail,
            documentation: { value: info.doc },
            range,
            sortText: "3_" + name,
          });
        }

        for (const symbol of parseSymbols(model)) {
          if (symbol.kind !== "newcommand") continue;
          suggestions.push({
            label: symbol.name,
            kind: monaco.languages.CompletionItemKind.Function,
            insertText: symbol.name,
            detail: "(user macro) " + symbol.name,
            documentation: { value: "```latex\n" + symbol.detail + "\n```" },
            range,
            sortText: "1_" + symbol.name,
          });
        }

        for (const snippet of snippets) {
          suggestions.push({
            label: snippet.label,
            filterText: snippet.label,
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
        return { suggestions };
      }

      return { suggestions };
    },
  });

  // ────────────────────────────────────────────────────────────────────
  //  HOVER PROVIDER
  // ────────────────────────────────────────────────────────────────────
  monaco.languages.registerHoverProvider(LANG_ID, {
    provideHover: function (model, position) {
      const environment = environmentAt(model, position);
      if (environment) {
        const info = envDocs[environment.name];
        return {
          range: new monaco.Range(
            position.lineNumber,
            environment.startColumn,
            position.lineNumber,
            environment.endColumn,
          ),
          contents: [
            { value: "**`" + environment.name + "`** (environment)" },
            { value: info ? info.doc : "A LaTeX environment." },
          ],
        };
      }

      const key = keyAtPosition(model, position);
      if (key) {
        const declaration =
          key.command === "label" || key.command === "bibitem"
            ? null
            : findDeclaration(model, key.key, key.mode);
        const contents = [
          {
            value:
              "**`" +
              key.key +
              "`** (" +
              (key.mode === "label" ? "label" : "citation key") +
              ")",
          },
        ];
        if (declaration) {
          contents.push({ value: "Defined at line " + declaration.lineNumber + "." });
        }
        return {
          range: new monaco.Range(
            key.lineNumber,
            key.startColumn,
            key.lineNumber,
            key.endColumn,
          ),
          contents,
        };
      }

      const command = commandAt(model, position);
      if (!command) return null;

      const info = docs[command.name];
      if (info) {
        return {
          range: new monaco.Range(
            position.lineNumber,
            command.startColumn,
            position.lineNumber,
            command.endColumn,
          ),
          contents: [
            { value: "**`\\" + command.name + "`**" },
            { value: info.doc },
          ],
        };
      }

      const symbol = parseSymbols(model).find((s) => s.name === command.name);
      if (symbol) {
        return {
          range: new monaco.Range(
            position.lineNumber,
            command.startColumn,
            position.lineNumber,
            command.endColumn,
          ),
          contents: [
            { value: "**(user macro) `\\" + symbol.name + "`**" },
            { value: "```latex\n" + symbol.detail + "\n```" },
            { value: "Defined at line " + symbol.line + "." },
          ],
        };
      }

      return null;
    },
  });

  // ────────────────────────────────────────────────────────────────────
  //  DEFINITION PROVIDER
  // ────────────────────────────────────────────────────────────────────
  monaco.languages.registerDefinitionProvider(LANG_ID, {
    provideDefinition: function (model, position) {
      const key = keyAtPosition(model, position);
      if (key) {
        const declaration = findDeclaration(model, key.key, key.mode);
        if (!declaration) return null;
        return {
          uri: model.uri,
          range: new monaco.Range(
            declaration.lineNumber,
            declaration.startColumn,
            declaration.lineNumber,
            declaration.endColumn,
          ),
        };
      }

      // A user macro resolves to its `\newcommand` / `\def`.
      const command = commandAt(model, position);
      if (!command) return null;
      const symbol = parseSymbols(model).find(
        (s) => s.kind === "newcommand" && s.name === command.name,
      );
      if (!symbol) return null;
      return {
        uri: model.uri,
        range: new monaco.Range(symbol.line, symbol.column, symbol.line, symbol.endColumn),
      };
    },
  });

  // ────────────────────────────────────────────────────────────────────
  //  REFERENCE PROVIDER
  // ────────────────────────────────────────────────────────────────────
  monaco.languages.registerReferenceProvider(LANG_ID, {
    provideReferences: function (model, position) {
      const key = keyAtPosition(model, position);
      if (!key) return [];
      return keySpans(model, key.key, key.mode).map((span) => ({
        uri: model.uri,
        range: new monaco.Range(
          span.lineNumber,
          span.startColumn,
          span.lineNumber,
          span.endColumn,
        ),
      }));
    },
  });

  // ────────────────────────────────────────────────────────────────────
  //  RENAME PROVIDER
  // ────────────────────────────────────────────────────────────────────
  monaco.languages.registerRenameProvider(LANG_ID, {
    resolveRenameLocation: function (
      model,
      position,
    ): Monaco.languages.ProviderResult<
      Monaco.languages.RenameLocation & Monaco.languages.Rejection
    > {
      const key = keyAtPosition(model, position);
      if (key) {
        return {
          range: new monaco.Range(
            key.lineNumber,
            key.startColumn,
            key.lineNumber,
            key.endColumn,
          ),
          text: key.key,
        };
      }

      const command = commandAt(model, position);
      const symbol =
        command &&
        parseSymbols(model).find(
          (s) => s.kind === "newcommand" && s.name === command.name,
        );
      if (command && symbol) {
        return {
          range: new monaco.Range(
            position.lineNumber,
            command.startColumn + 1,
            position.lineNumber,
            command.endColumn,
          ),
          text: command.name,
        };
      }

      const cursorRange = new monaco.Range(
        position.lineNumber,
        position.column,
        position.lineNumber,
        position.column,
      );
      return {
        range: cursorRange,
        text: "",
        rejectReason: "Place the cursor on a label, citation key or user macro.",
      };
    },
    provideRenameEdits: function (
      model,
      position,
      newName,
    ): Monaco.languages.ProviderResult<
      Monaco.languages.WorkspaceEdit & Monaco.languages.Rejection
    > {
      const key = keyAtPosition(model, position);
      if (key) {
        if (!newName.trim()) {
          return { edits: [], rejectReason: "The new name must not be empty." };
        }
        const spans = keySpans(model, key.key, key.mode);
        if (spans.length === 0) return null;
        return {
          edits: spans.map((span) => ({
            resource: model.uri,
            versionId: model.getVersionId(),
            textEdit: {
              range: new monaco.Range(
                span.lineNumber,
                span.startColumn,
                span.lineNumber,
                span.endColumn,
              ),
              text: newName,
            },
          })),
        };
      }

      const command = commandAt(model, position);
      const symbol =
        command &&
        parseSymbols(model).find(
          (s) => s.kind === "newcommand" && s.name === command.name,
        );
      if (!command || !symbol) return null;
      if (!/^[A-Za-z@]+$/.test(newName)) {
        return {
          edits: [],
          rejectReason: "A macro name may only contain letters and @.",
        };
      }
      const occurrences = commandOccurrences(model, command.name);
      if (occurrences.length === 0) return null;
      return {
        edits: occurrences.map((occurrence) => ({
          resource: model.uri,
          versionId: model.getVersionId(),
          textEdit: {
            range: new monaco.Range(
              occurrence.lineNumber,
              occurrence.startColumn,
              occurrence.lineNumber,
              occurrence.endColumn,
            ),
            text: newName,
          },
        })),
      };
    },
  });

  // ────────────────────────────────────────────────────────────────────
  //  DOCUMENT SYMBOL PROVIDER
  // ────────────────────────────────────────────────────────────────────
  const symbolKind = (kind: LatexSymbol["kind"]) => {
    switch (kind) {
      case "part":
      case "chapter":
        return monaco.languages.SymbolKind.Module;
      case "section":
        return monaco.languages.SymbolKind.Class;
      case "subsection":
        return monaco.languages.SymbolKind.Method;
      case "subsubsection":
        return monaco.languages.SymbolKind.Function;
      case "paragraph":
      case "subparagraph":
        return monaco.languages.SymbolKind.Variable;
      case "label":
        return monaco.languages.SymbolKind.Key;
      case "environment":
        return monaco.languages.SymbolKind.Object;
      case "newcommand":
        return monaco.languages.SymbolKind.Function;
    }
  };

  monaco.languages.registerDocumentSymbolProvider(LANG_ID, {
    provideDocumentSymbols: function (model) {
      return parseSymbols(model).map((symbol) => ({
        name:
          symbol.kind === "environment" || symbol.kind === "newcommand"
            ? symbol.name
            : (symbol.kind === "label" ? "#" + symbol.name : symbol.name),
        detail: symbol.detail,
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
  //  SIGNATURE HELP PROVIDER
  // ────────────────────────────────────────────────────────────────────
  const signatures: Record<
    string,
    {
      label: string;
      documentation: string;
      parameters: { label: string; documentation: string }[];
    }
  > = {
    documentclass: {
      label: "\\documentclass[options]{class}",
      documentation: "Selects the document class.",
      parameters: [
        { label: "options", documentation: "Class options such as `11pt`, `a4paper`." },
        { label: "class", documentation: "`article`, `report`, `book`, `beamer`, ..." },
      ],
    },
    usepackage: {
      label: "\\usepackage[options]{package}",
      documentation: "Loads a package.",
      parameters: [
        { label: "options", documentation: "Package options." },
        { label: "package", documentation: "The package name." },
      ],
    },
    newcommand: {
      label: "\\newcommand{\\name}[arguments][default]{body}",
      documentation: "Defines a new macro.",
      parameters: [
        { label: "\\name", documentation: "The macro name." },
        { label: "arguments", documentation: "The number of arguments." },
        { label: "default", documentation: "Default value of the first argument." },
        { label: "body", documentation: "The replacement text." },
      ],
    },
    includegraphics: {
      label: "\\includegraphics[options]{file}",
      documentation: "Includes an image.",
      parameters: [
        { label: "options", documentation: "`width`, `height`, `scale`, `angle`, ..." },
        { label: "file", documentation: "The image file." },
      ],
    },
    frac: {
      label: "\\frac{numerator}{denominator}",
      documentation: "A fraction.",
      parameters: [
        { label: "numerator", documentation: "The top part." },
        { label: "denominator", documentation: "The bottom part." },
      ],
    },
    sqrt: {
      label: "\\sqrt[degree]{value}",
      documentation: "A (n-th) square root.",
      parameters: [
        { label: "degree", documentation: "Optional root degree." },
        { label: "value", documentation: "The radicand." },
      ],
    },
    textcolor: {
      label: "\\textcolor{colour}{text}",
      documentation: "Coloured text.",
      parameters: [
        { label: "colour", documentation: "A colour name or model." },
        { label: "text", documentation: "The text to colour." },
      ],
    },
    cite: {
      label: "\\cite[note]{key,key}",
      documentation: "Cites bibliography entries.",
      parameters: [
        { label: "note", documentation: "An optional note." },
        { label: "key", documentation: "One or more citation keys." },
      ],
    },
    href: {
      label: "\\href{address}{text}",
      documentation: "A hyperlink.",
      parameters: [
        { label: "address", documentation: "The target URL." },
        { label: "text", documentation: "The link text." },
      ],
    },
    multicolumn: {
      label: "\\multicolumn{columns}{align}{text}",
      documentation: "Spans a table cell across several columns.",
      parameters: [
        { label: "columns", documentation: "The number of columns." },
        { label: "align", documentation: "The column specifier, e.g. `c`." },
        { label: "text", documentation: "The cell content." },
      ],
    },
    begin: {
      label: "\\begin{environment}",
      documentation: "Starts an environment.",
      parameters: [{ label: "environment", documentation: "The environment name." }],
    },
    end: {
      label: "\\end{environment}",
      documentation: "Ends an environment.",
      parameters: [{ label: "environment", documentation: "The environment name." }],
    },
    tag: {
      label: "\\tag{label}",
      documentation: "Overrides the equation number.",
      parameters: [{ label: "label", documentation: "The tag text." }],
    },
    label: {
      label: "\\label{key}",
      documentation: "Defines a cross-reference key.",
      parameters: [{ label: "key", documentation: "The reference key." }],
    },
    ref: {
      label: "\\ref{key}",
      documentation: "References a label.",
      parameters: [{ label: "key", documentation: "The reference key." }],
    },
  };

  monaco.languages.registerSignatureHelpProvider(LANG_ID, {
    signatureHelpTriggerCharacters: ["{", ",", "["],
    signatureHelpRetriggerCharacters: [","],
    provideSignatureHelp: function (model, position) {
      const before = model.getValueInRange({
        startLineNumber: position.lineNumber,
        startColumn: 1,
        endLineNumber: position.lineNumber,
        endColumn: position.column,
      });
      const match = before.match(
        /\\([a-zA-Z@]+)(\*?)\s*(?:\[[^\]]*\]\s*)*\{([^{}]*)$/,
      );
      if (!match) return null;
      const info = signatures[match[1]];
      if (!info) return null;

      let depth = 0;
      let commaCount = 0;
      for (const ch of match[3]) {
        if (ch === "(" || ch === "[") depth++;
        else if (ch === ")" || ch === "]") depth--;
        else if (ch === "," && depth === 0) commaCount++;
      }

      return {
        value: {
          signatures: [
            {
              label: info.label,
              documentation: info.documentation,
              parameters: info.parameters.map((parameter) => ({
                label: parameter.label,
                documentation: parameter.documentation,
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
  //  FOLDING RANGE PROVIDER
  // ────────────────────────────────────────────────────────────────────
  monaco.languages.registerFoldingRangeProvider(LANG_ID, {
    provideFoldingRanges: function (model) {
      const lines = model.getLinesContent();
      const ranges: Monaco.languages.FoldingRange[] = [];
      const seen = new Set<string>();

      const add = (
        startLine: number,
        endLine: number,
        kind?: Monaco.languages.FoldingRangeKind,
      ) => {
        if (endLine <= startLine) return;
        const key = startLine + ":" + endLine;
        if (seen.has(key)) return;
        seen.add(key);
        ranges.push({ start: startLine + 1, end: endLine + 1, kind });
      };

      // Sections fold until the next section of the same or a higher level.
      const sections: { line: number; level: number }[] = [];
      for (let i = 0; i < lines.length; i++) {
        const match = stripComment(lines[i]).match(SECTION_RE);
        if (match) sections.push({ line: i, level: SECTION_LEVELS[match[1]] });
      }
      for (let s = 0; s < sections.length; s++) {
        const current = sections[s];
        let end = lines.length - 1;
        for (let n = s + 1; n < sections.length; n++) {
          if (sections[n].level <= current.level) {
            end = sections[n].line - 1;
            break;
          }
        }
        add(current.line, end, monaco.languages.FoldingRangeKind.Region);
      }

      // Environments fold from \begin to the matching \end.
      const environmentStack: { name: string; line: number }[] = [];
      const verbatimLines = new Set<number>();
      let openVerbatim: number | null = null;
      for (let i = 0; i < lines.length; i++) {
        const code = stripComment(lines[i]);
        const re = /\\(begin|end)\s*\{([^}]*)\}/g;
        let match: RegExpExecArray | null;
        while ((match = re.exec(code)) !== null) {
          const name = match[2].trim();
          if (match[1] === "begin") {
            environmentStack.push({ name, line: i });
            if (openVerbatim === null && /^(verbatim|lstlisting|minted)$/.test(name)) {
              openVerbatim = i;
            }
          } else {
            for (let s = environmentStack.length - 1; s >= 0; s--) {
              if (environmentStack[s].name === name) {
                const open = environmentStack[s].line;
                environmentStack.length = s;
                add(open, i, monaco.languages.FoldingRangeKind.Region);
                break;
              }
            }
            if (openVerbatim !== null && /^(verbatim|lstlisting|minted)$/.test(name)) {
              for (let v = openVerbatim; v <= i; v++) verbatimLines.add(v);
              openVerbatim = null;
            }
          }
        }
      }

      // Consecutive full-line comments.
      let commentStart = -1;
      for (let i = 0; i < lines.length; i++) {
        if (/^\s*%/.test(lines[i])) {
          if (commentStart < 0) commentStart = i;
        } else if (commentStart >= 0) {
          add(commentStart, i - 1, monaco.languages.FoldingRangeKind.Comment);
          commentStart = -1;
        }
      }
      if (commentStart >= 0) {
        add(commentStart, lines.length - 1, monaco.languages.FoldingRangeKind.Comment);
      }

      // Brace-delimited blocks.
      const braces: number[] = [];
      for (let i = 0; i < lines.length; i++) {
        if (verbatimLines.has(i)) continue;
        const code = stripComment(lines[i]);
        for (let c = 0; c < code.length; c++) {
          if (code[c] === "\\") {
            c++;
            continue;
          }
          if (code[c] === "{") {
            braces.push(i);
          } else if (code[c] === "}" && braces.length > 0) {
            const open = braces.pop()!;
            add(open, i, monaco.languages.FoldingRangeKind.Region);
          }
        }
      }

      return ranges;
    },
  });
};
