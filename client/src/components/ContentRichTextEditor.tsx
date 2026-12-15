import { useEditor, EditorContent } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import { Underline } from "@tiptap/extension-underline";
import { TextAlign } from "@tiptap/extension-text-align";
import { Color } from "@tiptap/extension-color";
import { TextStyle } from "@tiptap/extension-text-style";
import { Highlight } from "@tiptap/extension-highlight";
import { Link } from "@tiptap/extension-link";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";
import { Image } from "@tiptap/extension-image";
import { AlignCenter, AlignLeft, AlignRight, Bold, Code, Highlighter, Image as ImageIcon, Italic, Link as LinkIcon, List, ListOrdered, Quote, Redo, Strikethrough, Table as TableIcon, Underline as UnderlineIcon, Undo } from "lucide-react";

export default function ContentRichTextEditor({ value, onChange, assetUrl }: { value: string; onChange: (html: string) => void; assetUrl?: string }) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      Link.configure({ openOnClick: false, autolink: true }),
      Table.configure({ resizable: false }),
      TableRow,
      TableCell,
      TableHeader,
      Image,
    ],
    content: value,
    onUpdate: ({ editor: current }) => onChange(current.getHTML()),
  }, [value]);

  if (!editor) return null;
  const buttonClass = (active = false) => `content-editor-button ${active ? "is-active" : ""}`;
  const insertLink = () => {
    const url = window.prompt("Enter a secure URL or site path");
    if (url) editor.chain().focus().setLink({ href: url }).run();
  };
  const insertImage = () => {
    const src = assetUrl ?? window.prompt("Choose an uploaded public asset or enter its approved public path");
    if (src) editor.chain().focus().setImage({ src, alt: "" }).run();
  };

  return <div className="content-rich-editor">
    <div className="content-editor-toolbar" aria-label="Rich text controls">
      <button type="button" className={buttonClass()} onClick={() => editor.chain().focus().undo().run()} aria-label="Undo"><Undo size={14} /></button>
      <button type="button" className={buttonClass()} onClick={() => editor.chain().focus().redo().run()} aria-label="Redo"><Redo size={14} /></button>
      <span />
      {[1, 2, 3, 4, 5, 6].map(level => <button key={level} type="button" className={buttonClass(editor.isActive("heading", { level }))} onClick={() => editor.chain().focus().toggleHeading({ level: level as 1 | 2 | 3 | 4 | 5 | 6 }).run()} aria-label={`Heading ${level}`}>H{level}</button>)}
      <span />
      <button type="button" className={buttonClass(editor.isActive("bold"))} onClick={() => editor.chain().focus().toggleBold().run()} aria-label="Bold"><Bold size={14} /></button>
      <button type="button" className={buttonClass(editor.isActive("italic"))} onClick={() => editor.chain().focus().toggleItalic().run()} aria-label="Italic"><Italic size={14} /></button>
      <button type="button" className={buttonClass(editor.isActive("underline"))} onClick={() => editor.chain().focus().toggleUnderline().run()} aria-label="Underline"><UnderlineIcon size={14} /></button>
      <button type="button" className={buttonClass(editor.isActive("strike"))} onClick={() => editor.chain().focus().toggleStrike().run()} aria-label="Strikethrough"><Strikethrough size={14} /></button>
      <button type="button" className={buttonClass(editor.isActive("bulletList"))} onClick={() => editor.chain().focus().toggleBulletList().run()} aria-label="Bulleted list"><List size={14} /></button>
      <button type="button" className={buttonClass(editor.isActive("orderedList"))} onClick={() => editor.chain().focus().toggleOrderedList().run()} aria-label="Numbered list"><ListOrdered size={14} /></button>
      <button type="button" className={buttonClass(editor.isActive("blockquote"))} onClick={() => editor.chain().focus().toggleBlockquote().run()} aria-label="Quote"><Quote size={14} /></button>
      <span />
      <button type="button" className={buttonClass(editor.isActive({ textAlign: "left" }))} onClick={() => editor.chain().focus().setTextAlign("left").run()} aria-label="Align left"><AlignLeft size={14} /></button>
      <button type="button" className={buttonClass(editor.isActive({ textAlign: "center" }))} onClick={() => editor.chain().focus().setTextAlign("center").run()} aria-label="Align centre"><AlignCenter size={14} /></button>
      <button type="button" className={buttonClass(editor.isActive({ textAlign: "right" }))} onClick={() => editor.chain().focus().setTextAlign("right").run()} aria-label="Align right"><AlignRight size={14} /></button>
      <button type="button" className={buttonClass(editor.isActive("link"))} onClick={insertLink} aria-label="Insert link"><LinkIcon size={14} /></button>
      <button type="button" className={buttonClass()} onClick={insertImage} aria-label="Insert selected public image"><ImageIcon size={14} /></button>
      <button type="button" className={buttonClass()} onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} aria-label="Insert table"><TableIcon size={14} /></button>
      <label className={buttonClass()} aria-label="Highlight colour"><Highlighter size={14} /><input type="color" onChange={event => editor.chain().focus().setHighlight({ color: event.target.value }).run()} /></label>
      <button type="button" className={buttonClass(editor.isActive("code"))} onClick={() => editor.chain().focus().toggleCode().run()} aria-label="Inline code"><Code size={14} /></button>
    </div>
    <EditorContent editor={editor} className="content-editor-surface" />
  </div>;
}
