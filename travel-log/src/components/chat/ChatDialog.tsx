import React, { useId, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import Modal from '../Modal';

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}

// společný rámeček dialogů chatu (nová konverzace, nastavení skupiny, potvrzení smazání)
const ChatDialog: React.FC<Props> = ({ title, onClose, children, className }) => {
  const { t } = useLanguage();
  const titleId = useId();

  return (
    <Modal onClose={onClose} labelledBy={titleId} className={`dialog dialog-form chat-dialog ${className ?? ''}`}>
      <button type="button" className="dialog-close" onClick={onClose} aria-label={t('trip_detail.close')}><X size={18} /></button>
      <h2 id={titleId}>{title}</h2>
      {children}
    </Modal>
  );
};

export default ChatDialog;
