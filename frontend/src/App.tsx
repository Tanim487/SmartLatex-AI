import { useState, useEffect } from 'react';
import Editor from './components/Editor';
import { $getRoot, $getSelection, type EditorState, type LexicalEditor, FORMAT_TEXT_COMMAND, FORMAT_ELEMENT_COMMAND, $isRangeSelection, $createParagraphNode, $createTextNode } from 'lexical';
import { $setBlocksType, $patchStyleText } from '@lexical/selection';
import { $createHeadingNode, type HeadingTagType, $isHeadingNode } from '@lexical/rich-text';
import { INSERT_UNORDERED_LIST_COMMAND, INSERT_ORDERED_LIST_COMMAND } from '@lexical/list';
import { INSERT_TABLE_COMMAND } from '@lexical/table';
import { $createEquationNode } from './components/EquationNode';
import { $createImageNode } from './components/ImageNode';

function App() {
  const [syncStatus, setSyncStatus] = useState<string>("Ready");
  const [latexBody, setLatexBody] = useState<string>(""); // Just the body content
  const [suggestion, setSuggestion] = useState<string>("");
  const [activeEditor, setActiveEditor] = useState<LexicalEditor | null>(null);
  const [activeTab, setActiveTab] = useState<string>('Home');

  // --- 1. VISUAL ACTIVE STATES ---
  const [isBold, setIsBold] = useState(false);
  const [isItalic, setIsItalic] = useState(false);
  const [isUnderline, setIsUnderline] = useState(false);
  const [isCode, setIsCode] = useState(false);
  const [activeBlock, setActiveBlock] = useState<string>('paragraph');

  // --- 2. DOCUMENT METADATA STATE (Separates Setup from Visual Editor) ---
  const [docConfig, setDocConfig] = useState({
    hasTitle: false,
    hasToc: false,
    docClass: 'article'
  });

  useEffect(() => {
    if (!activeEditor) return;
    return activeEditor.registerUpdateListener(({ editorState }) => {
      editorState.read(() => {
        const selection = $getSelection();
        if ($isRangeSelection(selection)) {
          setIsBold(selection.hasFormat('bold'));
          setIsItalic(selection.hasFormat('italic'));
          setIsUnderline(selection.hasFormat('underline'));
          setIsCode(selection.hasFormat('code'));

          const anchorNode = selection.anchor.getNode();
          const element = anchorNode.getKey() === 'root' ? anchorNode : anchorNode.getTopLevelElementOrThrow();
          if ($isHeadingNode(element)) {
            setActiveBlock(element.getTag()); 
          } else {
            setActiveBlock(element.getType()); 
          }
        }
      });
    });
  }, [activeEditor]);

  // --- FORMATTING LOGIC ---
  const formatHeading = (tag: HeadingTagType) => {
    activeEditor?.update(() => {
      const selection = $getSelection();
      if ($isRangeSelection(selection)) $setBlocksType(selection, () => $createHeadingNode(tag));
    });
  };

  const formatText = (command: 'bold' | 'italic' | 'underline' | 'code') => activeEditor?.dispatchCommand(FORMAT_TEXT_COMMAND, command);
  const formatAlign = (payload: 'left' | 'center' | 'right') => activeEditor?.dispatchCommand(FORMAT_ELEMENT_COMMAND, payload);
  const toggleList = (type: 'bullet' | 'number') => activeEditor?.dispatchCommand(type === 'bullet' ? INSERT_UNORDERED_LIST_COMMAND : INSERT_ORDERED_LIST_COMMAND, undefined);
  
  const applyFontSize = (size: string) => {
    activeEditor?.update(() => {
      const selection = $getSelection();
      if ($isRangeSelection(selection)) $patchStyleText(selection, { 'font-size': size });
    });
  };

  const insertEquation = () => {
    const equation = prompt('Enter LaTeX equation (e.g., E = mc^2):', 'E = mc^2');
    if (equation) {
      activeEditor?.update(() => {
        const selection = $getSelection();
        if ($isRangeSelection(selection)) {
          const equationNode = $createEquationNode(equation);
          selection.insertNodes([equationNode]);
        }
      });
    }
  };

  const insertImage = () => {
    const src = prompt('Enter image URL:', 'https://via.placeholder.com/400x300');
    const altText = prompt('Enter image caption:', 'Figure 1');
    if (src) {
      activeEditor?.update(() => {
        const selection = $getSelection();
        if ($isRangeSelection(selection)) {
          const imageNode = $createImageNode(src, altText || 'Image', 400);
          selection.insertNodes([imageNode]);
        }
      });
    }
  };

  const insertVisualBlock = (text: string, align: 'left' | 'center' | 'right' = 'center') => {
    activeEditor?.update(() => {
      const selection = $getSelection();
      if ($isRangeSelection(selection)) {
        const p = $createParagraphNode();
        p.setFormat(align);
        p.append($createTextNode(text));
        selection.insertNodes([p]);
      }
    });
  };

  const insertInlineText = (text: string) => {
    activeEditor?.update(() => {
      const selection = $getSelection();
      if ($isRangeSelection(selection)) selection.insertText(text);
    });
  };

  // --- DATA SYNC ---
  const handleEditorChange = async (editorState: EditorState, editor: LexicalEditor) => {
    setActiveEditor(editor);
    const currentText = editorState.read(() => $getRoot().getTextContent());
    const lastLine = currentText.split('\n').filter(t => t.trim() !== "").pop() || "";

    try {
      const res = await fetch("http://localhost:8000/api/save/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(editorState.toJSON()) });
      const data = await res.json();
      setLatexBody(data.latex); // Only saving the body text, not the preamble!

      if (lastLine.length > 2) {
        const suggestRes = await fetch("http://localhost:8000/api/suggest/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: lastLine }) });
        const sData = await suggestRes.json();
        setSuggestion(sData.suggestion === "paragraph" ? "" : sData.suggestion);
      } else { setSuggestion(""); }
    } catch (e) { setSyncStatus("Offline"); }
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Tab' && suggestion && activeEditor) {
      event.preventDefault();
      event.stopPropagation();
      formatHeading(suggestion as HeadingTagType);
      setSuggestion("");
      setTimeout(() => activeEditor.focus(), 0);
    }
  };

  // --- LATEX COMPILER (Combines Metadata + Body for the Right Panel) ---
  const generateLatexPreview = () => {
    let code = `% Your automatically generated LaTeX\n\\documentclass{${docConfig.docClass}}\n\\usepackage{graphicx}\n\\usepackage{amsmath}\n`;
    if (docConfig.hasTitle) code += `\n\\title{My Research Thesis}\n\\author{Author Name}\n\\date{\\today}\n`;
    code += `\n\\begin{document}\n\n`;
    if (docConfig.hasTitle) code += `\\maketitle\n\n`;
    if (docConfig.hasToc) code += `\\tableofcontents\n\\newpage\n\n`;
    code += latexBody || "% Write in the visual editor to generate body content...";
    code += `\n\n\\end{document}`;
    return code;
  };

  const handleDownloadPDF = async () => {
    try {
      setSyncStatus("Generating PDF...");
      const res = await fetch("http://localhost:8000/api/export/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ docConfig })
      });

      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'document.pdf';
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        setSyncStatus("Ready");
      } else {
        const errorData = await res.json();
        alert(`PDF Generation Failed: ${errorData.message}`);
        setSyncStatus("Ready");
      }
    } catch (error) {
      alert('Failed to generate PDF. Make sure the backend is running and pdflatex is installed.');
      setSyncStatus("Offline");
    }
  };

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <div style={styles.logo}>Σ SmartLatexAI</div>
        <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
          <div style={styles.statusText}>{syncStatus.toUpperCase()}</div>
          <button style={styles.primaryBtn} onClick={handleDownloadPDF}>Download PDF</button>
        </div>
      </header>

      <div style={styles.menuBar}>
        {['Home', 'Insert', 'Layout', 'Reference', 'Setup'].map(tab => (
          <div key={tab} style={{...styles.menuTab, ...(activeTab === tab ? styles.menuTabActive : {})}} onClick={() => setActiveTab(tab)}>{tab}</div>
        ))}
      </div>

      <div style={styles.workspace}>
        <aside style={styles.pane}>
          <div style={styles.paneLabel}>Toolbox</div>
          <div style={styles.paneContent}>
            
            <div style={styles.toolboxGroup}>
              {/* HOME TAB */}
              {activeTab === 'Home' && (
                <>
                  <div style={styles.sidebarSection}>
                    <h3 style={styles.sectionTitle}>Font Styles</h3>
                    <div style={styles.iconGrid}>
                      <button title="Heading 1 (\section)" style={{...styles.iconBtn, ...(activeBlock === 'h1' ? styles.iconBtnActive : {})}} onClick={() => formatHeading('h1')}><span style={{fontWeight: 900}}>H1</span></button>
                      <button title="Heading 2 (\subsection)" style={{...styles.iconBtn, ...(activeBlock === 'h2' ? styles.iconBtnActive : {})}} onClick={() => formatHeading('h2')}><span style={{fontWeight: 700}}>H2</span></button>
                      <button title="Normal Text (\paragraph)" style={{...styles.iconBtn, ...(activeBlock === 'paragraph' ? styles.iconBtnActive : {})}} onClick={() => formatHeading('paragraph' as HeadingTagType)}><span>¶</span></button>
                      <button title="Monospace Code (\texttt)" style={{...styles.iconBtn, ...(isCode ? styles.iconBtnActive : {})}} onClick={() => formatText('code')}><span style={{fontFamily: 'monospace'}}>{'<>'}</span></button>
                      <button title="Bold (\textbf)" style={{...styles.iconBtn, ...(isBold ? styles.iconBtnActive : {})}} onClick={() => formatText('bold')}><b style={{fontFamily: 'serif'}}>B</b></button>
                      <button title="Italic (\textit)" style={{...styles.iconBtn, ...(isItalic ? styles.iconBtnActive : {})}} onClick={() => formatText('italic')}><i style={{fontFamily: 'serif'}}>I</i></button>
                      <button title="Underline (\underline)" style={{...styles.iconBtn, ...(isUnderline ? styles.iconBtnActive : {})}} onClick={() => formatText('underline')}><u style={{fontFamily: 'serif'}}>U</u></button>
                    </div>
                  </div>
                  <div style={styles.sidebarSection}>
                    <h3 style={styles.sectionTitle}>Text Sizes</h3>
                    <div style={styles.iconGrid}>
                      <button title="Tiny" style={styles.iconBtn} onClick={() => applyFontSize('10px')}><span>Aa</span></button>
                      <button title="Small" style={styles.iconBtn} onClick={() => applyFontSize('14px')}><span>Aa</span></button>
                      <button title="Large" style={styles.iconBtn} onClick={() => applyFontSize('22px')}><span>Aa</span></button>
                      <button title="Huge" style={styles.iconBtn} onClick={() => applyFontSize('30px')}><span>Aa</span></button>
                    </div>
                  </div>
                </>
              )}

              {/* INSERT TAB */}
              {activeTab === 'Insert' && (
                <div style={styles.sidebarSection}>
                  <h3 style={styles.sectionTitle}>Visual Elements</h3>
                  <div style={styles.iconGrid}>
                    <button title="Insert Image" style={styles.iconBtn} onClick={insertImage}><span>🖼️</span></button>
                    <button title="Insert Visual Table" style={styles.iconBtn} onClick={() => activeEditor?.dispatchCommand(INSERT_TABLE_COMMAND, { columns: "3", rows: "3", includeHeaders: true })}><span>📊</span></button>
                    <button title="Insert Equation" style={styles.iconBtn} onClick={insertEquation}><span>∑</span></button>
                    <button title="Bullet List" style={styles.iconBtn} onClick={() => toggleList('bullet')}><span>•</span></button>
                    <button title="Number List" style={styles.iconBtn} onClick={() => toggleList('number')}><span>1.</span></button>
                  </div>
                </div>
              )}

              {/* LAYOUT TAB */}
              {activeTab === 'Layout' && (
                <div style={styles.sidebarSection}>
                  <h3 style={styles.sectionTitle}>Alignment</h3>
                  <div style={styles.iconGrid}>
                    <button title="Align Left" style={styles.iconBtn} onClick={() => formatAlign('left')}><span>⬅️</span></button>
                    <button title="Align Center" style={styles.iconBtn} onClick={() => formatAlign('center')}><span>↔️</span></button>
                    <button title="Align Right" style={styles.iconBtn} onClick={() => formatAlign('right')}><span>➡️</span></button>
                    <button title="Page Break" style={styles.iconBtn} onClick={() => insertVisualBlock('--- Page Break ---')}><span>📄</span></button>
                  </div>
                </div>
              )}

              {/* REFERENCE TAB (Updates State, not Visual Editor) */}
              {activeTab === 'Reference' && (
                 <div style={styles.sidebarSection}>
                   <h3 style={styles.sectionTitle}>Navigation</h3>
                   <div style={styles.iconGrid}>
                     <button title="Toggle TOC" style={{...styles.iconBtn, ...(docConfig.hasToc ? styles.iconBtnActive : {})}} onClick={() => setDocConfig(p => ({...p, hasToc: !p.hasToc}))}><span>📜</span></button>
                     <button title="Insert Citation" style={styles.iconBtn} onClick={() => insertInlineText('[1]')}><span>🏷️</span></button>
                   </div>
                 </div>
              )}

              {/* SETUP TAB (Updates State, not Visual Editor) */}
              {activeTab === 'Setup' && (
                 <div style={styles.sidebarSection}>
                   <h3 style={styles.sectionTitle}>Document Properties</h3>
                   <div style={styles.iconGrid}>
                     <button title="Toggle IEEE/Article Class" style={styles.iconBtn} onClick={() => setDocConfig(p => ({...p, docClass: p.docClass === 'article' ? 'IEEEtran' : 'article'}))}><span>⚙️</span></button>
                     <button title="Toggle Title Page" style={{...styles.iconBtn, ...(docConfig.hasTitle ? styles.iconBtnActive : {})}} onClick={() => setDocConfig(p => ({...p, hasTitle: !p.hasTitle}))}><span>📝</span></button>
                   </div>
                 </div>
              )}

            </div>
          </div>
        </aside>

        {/* PANE 2: DOCUMENT EDITOR */}
        <main style={styles.pane} onKeyDown={handleKeyDown}>
          <div style={{...styles.paneLabel, display: 'flex', justifyContent: 'space-between'}}>
            <span>Document Editor (Visual Only)</span>
            {suggestion && <span style={{color: '#58a6ff'}}>✨ Auto-format {suggestion.toUpperCase()} (TAB)</span>}
          </div>
          <div style={{...styles.paneContent, ...styles.docArea}}>
            <Editor onEditorChange={handleEditorChange} />
          </div>
        </main>

        {/* PANE 3: LATEX SOURCE */}
        <aside style={styles.pane}>
          <div style={styles.paneLabel}>Latex Output (Compiled)</div>
          <div style={{...styles.paneContent, ...styles.latexArea}}>
            <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}>
              {generateLatexPreview()}
            </pre>
          </div>
        </aside>

      </div>
    </div>
  );
}

// --- CSS-in-JS Styles ---
const styles: { [key: string]: React.CSSProperties } = {
  container: { fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif", backgroundColor: '#0b0e14', color: '#d1d5db', height: '100vh', width: '100vw', display: 'flex', flexDirection: 'column', overflow: 'hidden' },
  header: { backgroundColor: '#0d1117', padding: '15px 20px', borderBottom: '1px solid #30363d', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0, width: '100%', boxSizing: 'border-box' },
  logo: { fontWeight: 'bold', color: '#ffffff', fontSize: '1.4rem' },
  statusText: { fontSize: '11px', color: '#8b949e', fontWeight: 'bold', letterSpacing: '1px' },
  primaryBtn: { backgroundColor: '#1f6feb', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '6px', fontWeight: 600, cursor: 'pointer', fontSize: '13px' },
  menuBar: { backgroundColor: '#0d1117', borderBottom: '1px solid #30363d', display: 'flex', padding: '0 20px', gap: '5px', flexShrink: 0, width: '100%', boxSizing: 'border-box' },
  menuTab: { padding: '10px 18px', cursor: 'pointer', color: '#8b949e', fontSize: '13px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px', borderBottom: '2px solid transparent', transition: '0.2s' },
  menuTabActive: { color: 'white', backgroundColor: '#161b22', borderBottom: '2px solid #58a6ff' },
  workspace: { display: 'grid', gridTemplateColumns: '2fr 5fr 3fr', flex: 1, width: '100%', boxSizing: 'border-box', gap: '15px', padding: '15px', overflow: 'hidden', backgroundColor: '#0b0e14' },
  pane: { display: 'flex', flexDirection: 'column', border: '1px solid #30363d', borderRadius: '8px', backgroundColor: '#0d1117', overflow: 'hidden' },
  paneLabel: { backgroundColor: '#161b22', padding: '8px 15px', fontSize: '11px', fontWeight: 'bold', color: '#8b949e', textTransform: 'uppercase', letterSpacing: '1px', borderBottom: '1px solid #30363d', flexShrink: 0 },
  paneContent: { flex: 1, overflowY: 'auto', outline: 'none' },
  toolboxGroup: { display: 'flex', flexDirection: 'column', gap: '24px', padding: '15px' },
  sidebarSection: { display: 'flex', flexDirection: 'column' },
  sectionTitle: { fontSize: '11px', textTransform: 'uppercase', color: '#8b949e', marginBottom: '10px', borderBottom: '1px solid #30363d', paddingBottom: '4px' },
  
  iconGrid: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' },
  iconBtn: { aspectRatio: '1', display: 'flex', justifyContent: 'center', alignItems: 'center', backgroundColor: '#161b22', border: '1px solid #30363d', borderRadius: '6px', cursor: 'pointer', color: '#c9d1d9', fontSize: '18px', transition: 'all 0.2s ease' },
  iconBtnActive: { backgroundColor: 'rgba(31, 111, 235, 0.15)', color: '#58a6ff', borderColor: '#1f6feb', boxShadow: 'inset 0 0 0 1px #1f6feb' },
  
  docArea: { backgroundColor: '#ffffff', color: '#1f2328', padding: '50px', fontFamily: "'Times New Roman', Times, serif", fontSize: '16px', lineHeight: 1.6, boxShadow: 'inset 0 0 10px rgba(0,0,0,0.05)' },
  latexArea: { padding: '15px', fontFamily: "'Courier New', Courier, monospace", fontSize: '13px', color: '#79c0ff', lineHeight: 1.5, backgroundColor: '#0b0e14' }
};

export default App;