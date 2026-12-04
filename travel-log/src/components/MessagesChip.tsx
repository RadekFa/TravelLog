import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useMessages } from '../context/MessagesContext';
import { matchesPath } from './navItems';

// zprávy vpravo nahoře na telefonu (na počítači jsou v postranním panelu); odznak = nepřečtené + žádosti
const MessagesChip: React.FC = () => {
  const { t } = useLanguage();
  const { unread } = useMessages();
  const { pathname } = useLocation();
  const count = unread.messages + unread.requests;
  const active = matchesPath(pathname, ['/messages']);
  return (
    <Link to="/messages" className={`messages-chip${active ? ' active' : ''}`} aria-current={active ? 'page' : undefined}
          aria-label={count > 0 ? t('messages.chip_unread', { count }) : t('messages.title')}>
      <MessageCircle size={20} aria-hidden />
      {count > 0 && <span className="notif-count" aria-hidden>{count > 9 ? '9+' : count}</span>}
    </Link>
  );
};

export default MessagesChip;
