def parse_text_node(node):
    """Handles the actual text and its inline formatting (Bold, Italic)"""
    text = node.get("text", "")
    format_flag = node.get("format", 0)
    
    # Lexical uses bitwise numbers for formats: 1 is Bold, 2 is Italic
    if format_flag & 1:
        text = f"\\textbf{{{text}}}"
    if format_flag & 2:
        text = f"\\textit{{{text}}}"
        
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
        return f"{children_text}\n\n"
        
    elif node_type == "heading":
        tag = node.get("tag") # This tells us if it is h1 or h2
        if tag == "h1":
            return f"\\section{{{children_text}}}\n\n"
        elif tag == "h2":
            return f"\\subsection{{{children_text}}}\n\n"
            
    elif node_type == "root":
        return children_text
        
    return children_text

def generate_latex(json_data):
    """The main function we will call from our Django View"""
    # Start with the standard LaTeX document boilerplate
    latex_doc = "\\documentclass{article}\n"
    latex_doc += "\\begin{document}\n\n"
    
    # Extract the root of the Lexical JSON tree
    root = json_data.get("root", {})
    
    # Parse the entire document
    latex_doc += parse_node(root)
    
    # End the document
    latex_doc += "\\end{document}"
    
    return latex_doc