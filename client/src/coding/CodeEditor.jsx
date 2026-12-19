import { useLayoutEffect, useRef } from "react";
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter } from "@codemirror/view";
import { EditorState, Compartment } from "@codemirror/state";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { autocompletion, closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import { bracketMatching, indentOnInput, indentUnit, HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { javascript } from "@codemirror/lang-javascript";
import { tags } from "@lezer/highlight";

const syntax = {
  python: () => import("@codemirror/lang-python").then(module => module.python()),
  java: () => import("@codemirror/lang-java").then(module => module.java()),
};

const colors = HighlightStyle.define([
  { tag: [tags.keyword, tags.modifier], color: "#ffb38e" },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: "#f6d688" },
  { tag: [tags.string, tags.regexp], color: "#c8db91" },
  { tag: [tags.number, tags.bool, tags.null, tags.atom], color: "#96daca" },
  { tag: [tags.propertyName, tags.typeName], color: "#abd8ee" },
  { tag: tags.comment, color: "#b1bbae", fontStyle: "italic" },
]);

const palette = EditorView.theme({
  "&": { background: "#202921", color: "#faf6eb", fontSize: "15px", outline: "none" },
  "&.cm-focused": { outline: "none" },
  ".cm-content": { padding: "18px 0", caretColor: "#ffc791" },
  ".cm-line": { padding: "0 16px 0 12px" },
  ".cm-scroller": { fontFamily: "var(--mono)", lineHeight: "1.7", height: "100%" },
  ".cm-gutters": { background: "#202921", color: "#97a297", border: "none", paddingLeft: "10px" },
  ".cm-activeLine, .cm-activeLineGutter": { background: "#2b372c" },
  ".cm-content ::selection, .cm-content::selection": { backgroundColor: "#5b6346", color: "#fff" },
  ".cm-matchingBracket": { backgroundColor: "#566749" },
  ".cm-tooltip": { backgroundColor: "#344236", color: "#fff", border: "1px solid #647166" },
  ".cm-tooltip-autocomplete > ul > li[aria-selected]": { backgroundColor: "#934026" },
}, { dark: true });

export default function CodeEditor({ code, language, disabled, onChange, onRun }) {
  const host = useRef(null);
  const current = useRef(null);
  const editor = useRef(null);
  useLayoutEffect(() => { current.current = { code, onChange, onRun }; });

  useLayoutEffect(() => {
    const readOnly = new Compartment();
    const grammar = new Compartment();
    const view = new EditorView({
      parent: host.current,
      doc: current.current.code,
      extensions: [
        grammar.of(language === "javascript" ? javascript() : []),
        indentUnit.of(language === "javascript" ? "  " : "    "),
        palette, syntaxHighlighting(colors), lineNumbers(), highlightActiveLine(), highlightActiveLineGutter(),
        history(), closeBrackets(), bracketMatching(), indentOnInput(), autocompletion(),
        EditorView.lineWrapping, readOnly.of(EditorState.readOnly.of(false)),
        EditorView.contentAttributes.of({ "aria-label": "Solution code", spellcheck: "false" }),
        keymap.of([
          { key: "Mod-Enter", run: () => { current.current.onRun(); return true; } },
          ...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab,
        ]),
        EditorView.updateListener.of(update => {
          if (update.docChanged) current.current.onChange(update.state.doc.toString());
        }),
      ],
    });
    editor.current = { view, readOnly };
    if (Object.hasOwn(syntax, language)) {
      syntax[language]().then(extension => {
        if (editor.current?.view === view) view.dispatch({ effects: grammar.reconfigure(extension) });
      }).catch(() => console.warn("Syntax highlighting unavailable for " + language));
    }
    return () => {
      editor.current = null;
      view.destroy();
    };
  }, [language]);

  useLayoutEffect(() => {
    const { view, readOnly } = editor.current;
    view.dispatch({ effects: readOnly.reconfigure(EditorState.readOnly.of(disabled)) });
  }, [disabled, language]);

  return <div className="solution-editor" ref={host} />;
}
