import React from 'react';
import PageHeader from '../components/PageHeader';
import SectionTabs from '../components/SectionTabs';
import Wishlist from '../components/Wishlist';
import { useLanguage } from '../context/LanguageContext';
import { useWishlist } from '../context/WishlistContext';

// Objevovat → Seznam přání: státy, kam se chci podívat, a už splněné sny
const WishlistPage: React.FC = () => {
  const { t } = useLanguage();
  const { items, fulfilledCount } = useWishlist();

  return (
    <div className="wishlist-page">
      <div className="page">
        <SectionTabs section="explore" />
        <PageHeader
          eyebrow={items.length > 0 ? t('wishlist.fulfilled_of', { done: fulfilledCount, total: items.length }) : undefined}
          title={t('wishlist.title')}
          subtitle={t('wishlist.page_subtitle')}
        />
        <Wishlist />
      </div>
    </div>
  );
};

export default WishlistPage;
