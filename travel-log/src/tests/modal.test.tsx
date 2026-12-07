import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React, { useState } from 'react';
import Modal from '../components/Modal';

const Opener: React.FC<{ onInnerClose?: () => void }> = ({ onInnerClose }) => {
  const [open, setOpen] = useState(false);
  const [inner, setInner] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Otevřít</button>
      {open && (
        <Modal onClose={() => setOpen(false)} labelledBy="t1" className="dialog">
          <h2 id="t1">Vnější</h2>
          <button onClick={() => setInner(true)}>Další</button>
          {inner && (
            <Modal onClose={() => { setInner(false); onInnerClose?.(); }} labelledBy="t2" className="dialog">
              <h2 id="t2">Vnitřní</h2>
            </Modal>
          )}
        </Modal>
      )}
    </>
  );
};

describe('Modal', () => {
  it('má roli dialogu s nadpisem a zakáže posouvání stránky', () => {
    render(<Opener />);
    fireEvent.click(screen.getByText('Otevřít'));
    expect(screen.getByRole('dialog', { name: 'Vnější' })).toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');
  });

  it('Escape zavře jen nejvyšší okno, fokus se vrátí na otevírací tlačítko', () => {
    const onInnerClose = vi.fn();
    render(<Opener onInnerClose={onInnerClose} />);
    const opener = screen.getByText('Otevřít');
    opener.focus();
    fireEvent.click(opener);
    fireEvent.click(screen.getByText('Další'));
    expect(screen.getAllByRole('dialog')).toHaveLength(2);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onInnerClose).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('dialog', { name: 'Vnější' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Vnitřní' })).not.toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe('');
    expect(opener).toHaveFocus();
  });

  it('zavře se kliknutím vedle panelu, ne kliknutím do něj', () => {
    const onClose = vi.fn();
    render(<Modal onClose={onClose} labelledBy="t" className="dialog"><h2 id="t">Okno</h2></Modal>);
    fireEvent.mouseDown(screen.getByRole('dialog'));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.mouseDown(screen.getByRole('dialog').parentElement!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('u rozpracované úpravy klik vedle okno nezavře', () => {
    const onClose = vi.fn();
    render(<Modal onClose={onClose} labelledBy="t" className="dialog" closeOnBackdrop={false}><h2 id="t">Okno</h2></Modal>);
    fireEvent.mouseDown(screen.getByRole('dialog').parentElement!);
    expect(onClose).not.toHaveBeenCalled();
  });
});
