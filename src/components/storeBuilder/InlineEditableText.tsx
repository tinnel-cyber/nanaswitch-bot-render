import React, { useEffect, useRef, useState } from 'react';

interface Props {
  value: string;
  onCommit: (next: string) => void;
  className?: string;
  style?: React.CSSProperties;
  placeholder?: string;
}

/** Texte éditable en ligne : double-clic pour éditer, Entrée/blur pour valider, Échap pour annuler. */
export const InlineEditableText: React.FC<Props> = ({ value, onCommit, className, style, placeholder = '…' }) => {
  const [editing, setEditing] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!editing || !ref.current) return;
    const el = ref.current;
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }, [editing]);

  const finish = (commit: boolean) => {
    const el = ref.current;
    setEditing(false);
    if (commit && el) {
      const next = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (next !== value) onCommit(next);
    } else if (el) {
      el.textContent = value;
    }
  };

  return (
    <span
      ref={ref}
      className={className}
      style={{ ...style, outline: editing ? '1px dashed #60a5fa' : undefined, cursor: editing ? 'text' : undefined }}
      contentEditable={editing}
      suppressContentEditableWarning
      draggable={false}
      title={editing ? undefined : 'Double-clic pour modifier'}
      onDoubleClick={(e) => {
        e.stopPropagation();
        setEditing(true);
      }}
      onMouseDown={(e) => editing && e.stopPropagation()}
      onClick={(e) => editing && e.stopPropagation()}
      onDragStart={(e) => {
        if (editing) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onKeyDown={(e) => {
        if (!editing) return;
        e.stopPropagation();
        if (e.key === 'Enter') {
          e.preventDefault();
          finish(true);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          finish(false);
        }
      }}
      onBlur={() => editing && finish(true)}
    >
      {value || placeholder}
    </span>
  );
};

export default InlineEditableText;
