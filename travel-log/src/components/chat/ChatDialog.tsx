import React, { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import '../../styles/componentsStyles/Achievements.scss';

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}

// společný rámeček dialogů chatu (nová konverzace, nastavení skupiny); zavírá se Escapem nebo klikem vedle
const ChatDialog: React.FC<Props> = ({ title, onClose, children, className }) => {
  const { t } = useLanguage();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div className="share-dialog-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`share-dialog chat-dialog ${className ?? ''}`} role="dialog" aria-modal="true" aria-labelledby="chat-dialog-title">
        <button type="button" className="share-dialog-close" onClick={onClose} aria-label={t('trip_detail.close')}><X size={18} /></button>
        <h2 id="chat-dialog-title">{title}</h2>
        {children}
      </div>
    </div>,
    document.body,
  );
};

export default ChatDialog;
