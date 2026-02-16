def parse_text_node(node):
    """Handles the actual text and its inline formatting (Bold, Italic, Underline, Code)"""
    text = node.get("text", "")
    format_flag = node.get("format", 0)
    style = node.get("style", "")

    # Lexical uses bitwise numbers for formats:
    # 1 = Bold, 2 = Italic, 4 = Strikethrough, 8 = Underline, 16 = Code

    if format_flag & 16:
        text = f"\\texttt{{{text}}}"
    if format_flag & 1:
        text = f"\\textbf{{{text}}}"
    if format_flag & 2:
        text = f"\\textit{{{text}}}"
    if format_flag & 8:
        text = f"\\underline{{{text}}}"

    # Handle inline font size from style attribute
    if style and 'font-size' in style:
        size_map = {
            '10px': '\\tiny', '12px': '\\scriptsize', '14px': '\\small',
            '16px': '\\normalsize', '18px': '\\large', '20px': '\\Large',
            '22px': '\\LARGE', '24px': '\\huge', '30px': '\\Huge'
        }
        for px, latex in size_map.items():
            if px in style:
                text = f"{{{latex} {text}}}"
                break

    return text

def parse_node(node):
    """A recursive function that digs through the JSON tree"""
    node_type = node.get("type")

    # 1. If it's pure text, format it
    if node_type == "text":
        return parse_text_node(node)

    # 2. If it's a block, gather all the text inside it first
    children = node.get("children", [])
    children_text = "".join([parse_node(child) for child in children])

    # 3. Wrap the gathered text in the correct LaTeX tags
    if node_type == "paragraph":
        format_align = node.get("format", "")
        if format_align == "center":
            return f"\\begin{{center}}\n{children_text}\n\\end{{center}}\n\n"
        elif format_align == "right":
            return f"\\begin{{flushright}}\n{children_text}\n\\end{{flushright}}\n\n"
        elif format_align == "left":
            return f"\\begin{{flushleft}}\n{children_text}\n\\end{{flushleft}}\n\n"
        return f"{children_text}\n\n"

    elif node_type == "heading":
        tag = node.get("tag")
        if tag == "h1":
            return f"\\section{{{children_text}}}\n\n"
        elif tag == "h2":
            return f"\\subsection{{{children_text}}}\n\n"
        elif tag == "h3":
            return f"\\subsubsection{{{children_text}}}\n\n"

    elif node_type == "list":
        list_type = node.get("listType", "bullet")
        if list_type == "number":
            return f"\\begin{{enumerate}}\n{children_text}\\end{{enumerate}}\n\n"
        else:
            return f"\\begin{{itemize}}\n{children_text}\\end{{itemize}}\n\n"

    elif node_type == "listitem":
        return f"\\item {children_text}\n"

    elif node_type == "table":
        rows = children
        if not rows:
            return ""

        # Count columns from first row
        first_row_children = rows[0].get("children", []) if rows else []
        num_cols = len(first_row_children)

        if num_cols == 0:
            return ""

        # Build table header
        latex = f"\\begin{{table}}[h]\n\\centering\n\\begin{{tabular}}{{|{'c|' * num_cols}}}\n\\hline\n"

        for row in rows:
            cells = row.get("children", [])
            cell_contents = []
            for cell in cells:
                cell_text = "".join([parse_node(child) for child in cell.get("children", [])])
                cell_contents.append(cell_text.strip())
            latex += " & ".join(cell_contents) + " \\\\\n\\hline\n"

        latex += "\\end{tabular}\n\\end{table}\n\n"
        return latex

    elif node_type == "tablerow":
        return children_text

    elif node_type == "tablecell":
        return children_text

    elif node_type == "equation":
        equation = node.get("equation", "")
        return f"\\begin{{equation}}\n{equation}\n\\end{{equation}}\n\n"

    elif node_type == "image":
        src = node.get("src", "")
        alt_text = node.get("altText", "Image")
        width = node.get("width", None)

        # Extract filename from URL for LaTeX
        filename = src.split('/')[-1] if '/' in src else src

        latex = "\\begin{figure}[h]\n\\centering\n"
        if width:
            latex += f"\\includegraphics[width={width}px]{{{filename}}}\n"
        else:
            latex += f"\\includegraphics[width=0.8\\textwidth]{{{filename}}}\n"
        latex += f"\\caption{{{alt_text}}}\n\\end{{figure}}\n\n"
        return latex

    elif node_type == "root":
        return children_text

    return children_text

def generate_latex(json_data, doc_config=None):
    """The main function we will call from our Django View for PDF export"""
    if doc_config is None:
        doc_config = {'docClass': 'article', 'hasTitle': False, 'hasToc': False}

    # Start with the standard LaTeX document boilerplate
    latex_doc = f"\\documentclass{{{doc_config.get('docClass', 'article')}}}\n"
    latex_doc += "\\usepackage{graphicx}\n"
    latex_doc += "\\usepackage{amsmath}\n"

    # Add title if specified
    if doc_config.get('hasTitle', False):
        latex_doc += "\\title{My Research Thesis}\n"
        latex_doc += "\\author{Author Name}\n"
        latex_doc += "\\date{\\today}\n"

    latex_doc += "\n\\begin{document}\n\n"

    # Add maketitle after begin{document}
    if doc_config.get('hasTitle', False):
        latex_doc += "\\maketitle\n\n"

    # Add table of contents if specified
    if doc_config.get('hasToc', False):
        latex_doc += "\\tableofcontents\n\\newpage\n\n"

    # Extract the root of the Lexical JSON tree
    root = json_data.get("root", {})

    # Parse the entire document
    latex_doc += parse_node(root)

    # End the document
    latex_doc += "\\end{document}"

    return latex_doc