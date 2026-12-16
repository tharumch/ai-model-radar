// React Bits Animated List, adapted for stationary axis menus with keyboard navigation.
// https://reactbits.dev/components/animated-list · David Haz · public/react-bits-LICENSE.txt
import type { KeyboardEvent, ReactNode } from 'react';
import './AnimatedList.css';

interface ListProps<T> {
  items: T[];
  selected: string;
  renderItem: (item: T) => ReactNode;
  onItemSelect: (item: T) => void;
}

export default function AnimatedList<T extends { id: string }>({ items, selected, renderItem, onItemSelect }: ListProps<T>) {
  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const last = items.length - 1;
    let next: number;
    if (event.key === 'ArrowDown') next = Math.min(index + 1, last);
    else if (event.key === 'ArrowUp') next = Math.max(index - 1, 0);
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = last;
    else return;
    event.preventDefault();
    event.currentTarget.parentElement?.querySelectorAll('button')[next]?.focus();
  }

  return (
    <div className="animated-list__track">
      {items.map((item, index) => (
        <button key={item.id} type="button" aria-pressed={item.id === selected}
          onKeyDown={event => navigate(event, index)}
          onClick={() => onItemSelect(item)}>
          {renderItem(item)}
        </button>
      ))}
    </div>
  );
}
