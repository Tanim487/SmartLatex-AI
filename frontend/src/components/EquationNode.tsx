import type { EditorConfig, LexicalNode, NodeKey, SerializedLexicalNode, Spread } from 'lexical';
import { DecoratorNode as BaseDecoratorNode } from 'lexical';
import { BlockMath } from 'react-katex';
import 'katex/dist/katex.min.css';
import type { ReactElement } from 'react';

export type SerializedEquationNode = Spread<
  {
    equation: string;
  },
  SerializedLexicalNode
>;

export class EquationNode extends BaseDecoratorNode<ReactElement> {
  __equation: string;

  static getType(): string {
    return 'equation';
  }

  static clone(node: EquationNode): EquationNode {
    return new EquationNode(node.__equation, node.__key);
  }

  constructor(equation: string, key?: NodeKey) {
    super(key);
    this.__equation = equation;
  }

  createDOM(_config: EditorConfig): HTMLElement {
    const div = document.createElement('div');
    div.style.margin = '20px 0';
    div.style.textAlign = 'center';
    return div;
  }

  updateDOM(): false {
    return false;
  }

  static importJSON(serializedNode: SerializedEquationNode): EquationNode {
    const node = $createEquationNode(serializedNode.equation);
    return node;
  }

  exportJSON(): SerializedEquationNode {
    return {
      equation: this.__equation,
      type: 'equation',
      version: 1,
    };
  }

  getEquation(): string {
    return this.__equation;
  }

  setEquation(equation: string): void {
    const writable = this.getWritable();
    writable.__equation = equation;
  }

  decorate(): ReactElement {
    return (
      <div style={{ margin: '20px 0', textAlign: 'center' }}>
        <BlockMath math={this.__equation} />
      </div>
    );
  }
}

export function $createEquationNode(equation: string = 'E = mc^2'): EquationNode {
  return new EquationNode(equation);
}

export function $isEquationNode(node: LexicalNode | null | undefined): node is EquationNode {
  return node instanceof EquationNode;
}
