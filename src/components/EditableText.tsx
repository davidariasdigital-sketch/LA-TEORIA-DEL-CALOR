import React, { useEffect, useRef } from 'react';
import type { TextKey } from '../types';

interface EditableTextProps {
  editKey: TextKey;
  value: string;
  onChange: (key: TextKey, nextValue: string) => void;
  directEdit: boolean;
  as?: 'div' | 'span' | 'p' | 'h3' | 'strong' | 'a' | 'th';
  className?: string;
  style?: React.CSSProperties;
  href?: string;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
}

export const EditableText: React.FC<EditableTextProps> = ({
  editKey,
  value,
  onChange,
  directEdit,
  as = 'span',
  className,
  style,
  href,
  onClick,
}) => {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (document.activeElement !== el && el.textContent !== value) {
      el.textContent = value;
    }
  }, [value]);

  const handleInput = (e: React.FormEvent<HTMLElement>) => {
    const nextVal = e.currentTarget.textContent ?? '';
    onChange(editKey, nextVal);
  };

  const handleClick = (e: React.MouseEvent<HTMLElement>) => {
    if (directEdit && as === 'a') {
      e.preventDefault();
      return;
    }
    if (onClick) onClick(e);
  };

  const Tag = as as React.ElementType;

  return (
    <Tag
      ref={ref}
      data-edit-key={editKey}
      contentEditable={directEdit}
      suppressContentEditableWarning
      title={directEdit ? 'Haz clic para editar este texto' : undefined}
      className={className}
      style={style}
      href={as === 'a' ? href : undefined}
      onInput={handleInput}
      onClick={handleClick}
    >
      {value}
    </Tag>
  );
};
