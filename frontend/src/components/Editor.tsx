import { LexicalComposer } from '@lexical/react/LexicalComposer';
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin';
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { ListPlugin } from '@lexical/react/LexicalListPlugin';
import { TablePlugin } from '@lexical/react/LexicalTablePlugin';
import { useEffect } from 'react';
import type { EditorState, LexicalEditor } from 'lexical';
import { HeadingNode } from '@lexical/rich-text';
import { ListNode, ListItemNode } from '@lexical/list';
import { TableNode, TableCellNode, TableRowNode } from '@lexical/table';
import { EquationNode } from './EquationNode';
import { ImageNode } from './ImageNode';

function OnChangePlugin({ onChange }: { onChange: (editorState: EditorState, editor: LexicalEditor) => void }) {
  const [editor] = useLexicalComposerContext();
  useEffect(() => {
    return editor.registerUpdateListener(({ editorState }) => {
      onChange(editorState, editor); 
    });
  }, [editor, onChange]);
  return null;
}

export default function Editor({ onEditorChange }: { onEditorChange: (editorState: EditorState, editor: LexicalEditor) => void }) {
  const initialConfig = {
    namespace: 'SmartLatexEditor',
    nodes: [HeadingNode, ListNode, ListItemNode, TableNode, TableCellNode, TableRowNode, EquationNode, ImageNode],
    theme: {
      paragraph: 'editor-paragraph',
      list: {
        ul: 'editor-list-ul',
        ol: 'editor-list-ol',
        listitem: 'editor-listitem',
      },
      text: { bold: 'editor-text-bold', italic: 'editor-text-italic', underline: 'editor-text-underline' },
      heading: { h1: 'editor-heading-h1', h2: 'editor-heading-h2' },
      table: 'editor-table',
      tableCell: 'editor-table-cell',
      tableCellHeader: 'editor-table-cell-header',
    },
    onError: (error: Error) => console.error(error),
  };

  return (
    <LexicalComposer initialConfig={initialConfig}>
      <div style={{ position: "relative", height: "100%" }}>
        <RichTextPlugin
          contentEditable={<ContentEditable style={{ minHeight: "500px", outline: "none", fontSize: "16px", fontFamily: "'Times New Roman', Times, serif" }} />}
          placeholder={<div style={{ color: "#999", position: "absolute", top: "0", pointerEvents: "none" }}>Start typing your document...</div>}
          ErrorBoundary={LexicalErrorBoundary}
        />
      </div>
      <HistoryPlugin />
      <ListPlugin />
      <TablePlugin hasCellMerge={false} hasCellBackgroundColor={false} />
      <OnChangePlugin onChange={onEditorChange} />
    </LexicalComposer>
  );
}